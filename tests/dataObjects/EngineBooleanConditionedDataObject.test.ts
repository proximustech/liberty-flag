import {
  EngineBooleanConditionedConditionDataObject,
  EngineBooleanConditionedConditionDataObjectValidator,
  EngineBooleanConditionedDataObject,
} from "../../dataObjects/EngineBooleanConditionedDataObject";

const makeCondition = (
  overrides: Partial<EngineBooleanConditionedConditionDataObject> = {},
): EngineBooleanConditionedConditionDataObject => {
  const condition = new EngineBooleanConditionedConditionDataObject();
  condition.first_parameter = "plan";
  condition.second_parameter = "premium";
  condition.operator_parameter = "equal";
  return Object.assign(condition, overrides);
};

const validate = (condition: EngineBooleanConditionedConditionDataObject) =>
  EngineBooleanConditionedConditionDataObjectValidator.validateFunction(
    condition,
    EngineBooleanConditionedConditionDataObjectValidator.validateSchema,
  );

describe("EngineBooleanConditionedDataObject", () => {
  it("initializes with an empty conditions array", () => {
    const dataObject = new EngineBooleanConditionedDataObject();

    expect(dataObject.conditions).toEqual([]);
  });
});

describe("EngineBooleanConditionedConditionDataObject", () => {
  it("initializes with empty string parameters", () => {
    const condition = new EngineBooleanConditionedConditionDataObject();

    expect(condition.first_parameter).toBe("");
    expect(condition.second_parameter).toBe("");
    expect(condition.operator_parameter).toBe("");
  });

  it("accepts a valid equality condition", () => {
    expect(validate(makeCondition())).toEqual({ isValid: true, messages: [] });
  });

  it("accepts every supported operator", () => {
    for (const operator of [
      "equal",
      "different",
      "less_than",
      "greater_than",
      "is_in",
    ]) {
      expect(
        validate(
          makeCondition({
            operator_parameter: operator,
            second_parameter: operator.includes("than") ? "10" : "premium",
          }),
        ).isValid,
      ).toBe(true);
    }
  });

  it("requires the first parameter", () => {
    const result = validate(makeCondition({ first_parameter: "" }));

    expect(result.isValid).toBe(false);
    expect(result.messages).toContainEqual({
      field: "first_parameter",
      message: "Boolean condition: Key is required without spaces.",
    });
  });

  it("requires the operator parameter", () => {
    const result = validate(makeCondition({ operator_parameter: "" }));

    expect(result.isValid).toBe(false);
    expect(result.messages).toContainEqual({
      field: "operator_parameter",
      message: "Boolean condition (True IF ALL): Operator is required.",
    });
  });

  it("rejects unsupported operators", () => {
    const result = validate(
      makeCondition({ operator_parameter: "not-supported" }),
    );

    expect(result.isValid).toBe(false);
    expect(result.messages).toContainEqual({
      field: "operator_parameter",
      message:
        "The operator_parameter MUST be one of: equal,different,less_than,greater_than",
    });
  });

  it("requires a numeric second parameter for less_than and greater_than", () => {
    const empty = validate(
      makeCondition({ operator_parameter: "less_than", second_parameter: "" }),
    );
    const notNumeric = validate(
      makeCondition({
        operator_parameter: "greater_than",
        second_parameter: "abc",
      }),
    );

    expect(empty.isValid).toBe(false);
    expect(empty.messages).toContainEqual({
      field: "second_parameter",
      message:
        "Conditioned Boolean Engine : Value MUST NOT be empty for the 'Less than' or 'Greater than' comparison operators.",
    });
    expect(notNumeric.isValid).toBe(false);
    expect(notNumeric.messages).toContainEqual({
      field: "second_parameter",
      message:
        "Conditioned Boolean Engine: Value MUST be numeric for the 'Less than' or 'Greater than' comparison operators.",
    });
  });

  it("rejects special characters", () => {
    const result = validate(makeCondition({ first_parameter: "pl&an" }));

    expect(result.isValid).toBe(false);
    expect(result.messages).toContainEqual({
      field: "first_parameter",
      message: "Especial character NOT allowed.",
    });
  });

  it("rejects non string values", () => {
    const result = validate(
      makeCondition({ second_parameter: 10 as unknown as string }),
    );

    expect(result.isValid).toBe(false);
    expect(result.messages).toContainEqual({
      field: "second_parameter",
      message:
        "Boolean Conditions: First, Second and Operator parameters MUST be of type string. Even numbers.",
    });
  });
});
