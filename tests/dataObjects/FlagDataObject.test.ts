import {
  FlagDataObject,
  FlagContextDataObject,
  FlagDataObjectValidator,
  FlagDataObjectSpecs,
  FlagContextDataObjectValidator,
} from "../../dataObjects/FlagDataObject";

const UUID = "a".repeat(24);
const CONTEXT_UUID = "c".repeat(24);

const makeFlag = (overrides: Partial<FlagDataObject> = {}) => {
  const flag = new FlagDataObject();
  flag.name = "valid-flag";
  flag.description = "a".repeat(30);
  flag.bucket_uuid = UUID;
  flag.contexts = [];
  return Object.assign(flag, overrides);
};

const makeContext = (
  overrides: Partial<FlagContextDataObject> = {},
): FlagContextDataObject => {
  const context = new FlagContextDataObject();
  context.bucket_context_uuid = CONTEXT_UUID;
  context.engine = "boolean";
  context.engine_parameters = { boolean: { status: "true" } };
  return Object.assign(context, overrides);
};

const validate = (flag: FlagDataObject, oldData: any = false) =>
  FlagDataObjectValidator.validateFunction(
    flag,
    FlagDataObjectValidator.validateSchema,
    FlagDataObjectValidator.extraValidateFunction,
    { oldData },
  );

describe("FlagDataObject", () => {
  it("initializes with the expected defaults", () => {
    const flag = new FlagDataObject();

    expect(flag._id).toBe("");
    expect(flag.bucket_uuid).toBe("");
    expect(flag.uuid).toBe("");
    expect(flag.name).toBe("");
    expect(flag.tags).toEqual([]);
    expect(flag.description).toBe("");
    expect(flag.temp_data).toEqual({});
    expect(flag.contexts).toEqual([]);
  });

  it("exposes metadata specs for the form renderer", () => {
    expect(FlagDataObjectSpecs.metadata.name.label).toBe("Flag Name");
    expect(FlagDataObjectSpecs.metadata.description.inputType).toBe(
      "text_area",
    );
    expect(FlagDataObjectSpecs.htmlDataObjectRender).toBeDefined();
    expect(FlagDataObjectSpecs.htmlDataObjectFieldRender).toBeDefined();
  });

  it("accepts a valid flag without contexts", () => {
    expect(validate(makeFlag())).toEqual({ isValid: true, messages: [] });
  });

  it("requires a name and a bucket uuid", () => {
    const result = validate(makeFlag({ name: "", bucket_uuid: "" }));

    expect(result.isValid).toBe(false);
    expect(result.messages).toContainEqual({
      field: "name",
      message: "Flag name is required.",
    });
    expect(result.messages).toContainEqual({
      field: "bucket_uuid",
      message: "Bucket uuid is required.",
    });
  });

  it("rejects names with spaces, special characters and invalid lengths", () => {
    expect(validate(makeFlag({ name: "bad flag" })).isValid).toBe(false);
    expect(validate(makeFlag({ name: "flag<name" })).isValid).toBe(false);
    expect(validate(makeFlag({ name: "flag" })).isValid).toBe(false);
    expect(validate(makeFlag({ name: "f".repeat(30) })).isValid).toBe(true);
    expect(validate(makeFlag({ name: "f".repeat(31) })).isValid).toBe(false);
  });

  it("validates optional description length", () => {
    expect(validate(makeFlag({ description: "" })).isValid).toBe(true);
    expect(validate(makeFlag({ description: "a".repeat(29) })).isValid).toBe(
      false,
    );
    expect(validate(makeFlag({ description: "a".repeat(200) })).isValid).toBe(
      true,
    );
  });

  it("validates uuid and bucket uuid formats", () => {
    expect(validate(makeFlag({ uuid: "a".repeat(24) })).isValid).toBe(true);
    expect(validate(makeFlag({ uuid: "a".repeat(10) })).isValid).toBe(false);
    expect(validate(makeFlag({ bucket_uuid: "b".repeat(10) })).isValid).toBe(
      false,
    );
  });

  it("validates a boolean context", () => {
    expect(validate(makeFlag({ contexts: [makeContext()] })).isValid).toBe(
      true,
    );
    expect(
      validate(
        makeFlag({
          contexts: [
            makeContext({ engine_parameters: { boolean: { status: "yes" } } }),
          ],
        }),
      ).isValid,
    ).toBe(false);
  });

  it("rejects invalid context engine and bucket context uuid", () => {
    expect(
      validate(makeFlag({ contexts: [makeContext({ engine: "unknown" })] }))
        .isValid,
    ).toBe(false);
    expect(
      validate(
        makeFlag({
          contexts: [makeContext({ bucket_context_uuid: "short" })],
        }),
      ).isValid,
    ).toBe(false);
  });

  it("validates string engine parameters", () => {
    const validContext = makeContext({
      engine: "string",
      engine_parameters: { string: { value: "a", configuration: "a|b" } },
    });
    const invalidContext = makeContext({
      engine: "string",
      engine_parameters: { string: { value: "c", configuration: "a|b" } },
    });

    expect(validate(makeFlag({ contexts: [validContext] })).isValid).toBe(true);
    expect(validate(makeFlag({ contexts: [invalidContext] })).isValid).toBe(
      false,
    );
  });

  it("validates numeric engine parameters", () => {
    const validContext = makeContext({
      engine: "numeric",
      engine_parameters: {
        numeric: { value: "5", min_value: "1", max_value: "10" },
      },
    });
    const outOfRangeContext = makeContext({
      engine: "numeric",
      engine_parameters: {
        numeric: { value: "20", min_value: "1", max_value: "10" },
      },
    });

    expect(validate(makeFlag({ contexts: [validContext] })).isValid).toBe(true);
    expect(validate(makeFlag({ contexts: [outOfRangeContext] })).isValid).toBe(
      false,
    );
  });

  it.each([
    "boolean_conditioned_true",
    "boolean_conditioned_false",
    "boolean_conditionedor_true",
    "boolean_conditionedor_false",
  ])("validates %s conditions", (engine) => {
    const validContext = makeContext({
      engine,
      engine_parameters: {
        [engine]: {
          conditions: [
            {
              first_parameter: "plan",
              second_parameter: "premium",
              operator_parameter: "equal",
            },
          ],
        },
      },
    });
    const invalidContext = makeContext({
      engine,
      engine_parameters: {
        [engine]: {
          conditions: [
            {
              first_parameter: "plan",
              second_parameter: "premium",
              operator_parameter: "not-an-operator",
            },
          ],
        },
      },
    });

    expect(validate(makeFlag({ contexts: [validContext] })).isValid).toBe(true);
    expect(validate(makeFlag({ contexts: [invalidContext] })).isValid).toBe(
      false,
    );
  });

  it("prevents switching the string engine to another engine", () => {
    const oldFlag = makeFlag({
      contexts: [makeContext({ engine: "string", engine_parameters: {} })],
    });
    const newFlag = makeFlag({
      contexts: [makeContext({ engine: "numeric", engine_parameters: {} })],
    });

    const result = validate(newFlag, oldFlag);

    expect(result.isValid).toBe(false);
    expect(result.messages).toContainEqual({
      field: "engine",
      message: "Can NOT change the type of engine between string and others.",
    });
  });

  it("prevents switching the numeric engine to another engine", () => {
    const oldFlag = makeFlag({
      contexts: [makeContext({ engine: "numeric", engine_parameters: {} })],
    });
    const newFlag = makeFlag({
      contexts: [makeContext({ engine: "boolean", engine_parameters: {} })],
    });

    const result = validate(newFlag, oldFlag);

    expect(result.isValid).toBe(false);
    expect(result.messages).toContainEqual({
      field: "engine",
      message: "Can NOT change the type of engine between numeric and others.",
    });
  });

  it("allows keeping the same engine when updating", () => {
    const oldFlag = makeFlag({
      contexts: [makeContext({ engine: "string", engine_parameters: {} })],
    });
    const newFlag = makeFlag({
      contexts: [makeContext({ engine: "string", engine_parameters: {} })],
    });

    expect(validate(newFlag, oldFlag).isValid).toBe(true);
  });

  it("returns a validation error when the contexts structure is malformed", () => {
    const flag = makeFlag();
    (flag as any).contexts = undefined;

    const result = validate(flag);

    expect(result.isValid).toBe(false);
    expect(result.messages[0].field).toBe("Flag context");
    expect(result.messages[0].message).toContain("Java Script Error");
  });

  it("keeps the validate schema consistent with the specs", () => {
    expect(FlagDataObjectValidator.validateSchema.name.regexp).toBe(
      FlagDataObjectSpecs.metadata.name.validationRegexp,
    );
    expect(FlagDataObjectValidator.validateSchema.name.required).toBe(
      FlagDataObjectSpecs.metadata.name.validationRequired,
    );
  });
});

describe("FlagContextDataObject", () => {
  it("initializes with the expected defaults", () => {
    const context = new FlagContextDataObject();

    expect(context.bucket_context_uuid).toBe("");
    expect(context.engine).toBe("");
    expect(context.engine_parameters).toEqual({});
  });

  it("validates the context schema", () => {
    const result = FlagContextDataObjectValidator.validateFunction(
      makeContext(),
      FlagContextDataObjectValidator.validateSchema,
    );

    expect(result).toEqual({ isValid: true, messages: [] });
  });

  it.each([
    "numeric",
    "string",
    "boolean",
    "boolean_conditioned_true",
    "boolean_conditioned_false",
    "boolean_conditionedor_true",
    "boolean_conditionedor_false",
  ])("accepts the %s engine", (engine) => {
    const result = FlagContextDataObjectValidator.validateFunction(
      makeContext({ engine }),
      FlagContextDataObjectValidator.validateSchema,
    );

    expect(result.isValid).toBe(true);
  });

  it("rejects an invalid engine", () => {
    const result = FlagContextDataObjectValidator.validateFunction(
      makeContext({ engine: "invalid" }),
      FlagContextDataObjectValidator.validateSchema,
    );

    expect(result.isValid).toBe(false);
    expect(result.messages).toContainEqual({
      field: "engine",
      message: "Invalid context engine",
    });
  });
});
