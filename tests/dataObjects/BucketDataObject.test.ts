import {
  BucketDataObject,
  BucketContextDataObject,
  BucketDataObjectValidator,
  BucketDataObjectSpecs,
  BucketContextDataObjectValidator,
  BucketContextDataObjectSpecs,
} from "../../dataObjects/BucketDataObject";

const makeBucket = (overrides: Partial<BucketDataObject> = {}) => {
  const bucket = new BucketDataObject();
  bucket.name = "valid-bucket";
  bucket.description = "a".repeat(30);
  bucket.contexts = [];
  return Object.assign(bucket, overrides);
};

const validate = (bucket: BucketDataObject) =>
  BucketDataObjectValidator.validateFunction(
    bucket,
    BucketDataObjectValidator.validateSchema,
    BucketDataObjectValidator.extraValidateFunction,
  );

describe("BucketDataObject", () => {
  it("initializes with the expected defaults", () => {
    const bucket = new BucketDataObject();

    expect(bucket._id).toBe("");
    expect(bucket.uuid).toBe("");
    expect(bucket.name).toBe("");
    expect(bucket.tags).toEqual([]);
    expect(bucket.description).toBe("");
    expect(bucket.contexts).toEqual([]);
    expect(bucket.sub_buckets).toEqual([]);
    expect(bucket.temp_data).toEqual({});
  });

  it("exposes metadata specs for the form renderer", () => {
    expect(BucketDataObjectSpecs.metadata.name.label).toBe("Bucket Name");
    expect(BucketDataObjectSpecs.metadata.description.inputType).toBe(
      "text_area",
    );
    expect(BucketDataObjectSpecs.htmlDataObjectRender).toBeDefined();
    expect(BucketDataObjectSpecs.htmlDataObjectFieldRender).toBeDefined();
  });

  it("accepts a valid bucket", () => {
    expect(validate(makeBucket())).toEqual({ isValid: true, messages: [] });
  });

  it("requires a name", () => {
    const result = validate(makeBucket({ name: "" }));

    expect(result.isValid).toBe(false);
    expect(result.messages).toContainEqual({
      field: "name",
      message: "Bucket name is required.",
    });
  });

  it("rejects names shorter than five characters or longer than thirty", () => {
    expect(validate(makeBucket({ name: "buck" })).isValid).toBe(false);
    expect(validate(makeBucket({ name: "b".repeat(31) })).isValid).toBe(false);
    expect(validate(makeBucket({ name: "b".repeat(30) })).isValid).toBe(true);
  });

  it("rejects illegal characters in the name", () => {
    const result = validate(makeBucket({ name: "bad&name" }));

    expect(result.isValid).toBe(false);
    expect(result.messages[0].message).toBe("Especial character NOT allowed.");
  });

  it("allows an empty description but validates its length when present", () => {
    expect(validate(makeBucket({ description: "" })).isValid).toBe(true);
    expect(validate(makeBucket({ description: "a".repeat(29) })).isValid).toBe(
      false,
    );
    expect(validate(makeBucket({ description: "a".repeat(200) })).isValid).toBe(
      true,
    );
    expect(validate(makeBucket({ description: "a".repeat(201) })).isValid).toBe(
      false,
    );
  });

  it("only accepts an empty or 24 character uuid", () => {
    expect(validate(makeBucket({ uuid: "" })).isValid).toBe(true);
    expect(validate(makeBucket({ uuid: "a".repeat(24) })).isValid).toBe(true);
    expect(validate(makeBucket({ uuid: "a".repeat(23) })).isValid).toBe(false);
  });

  it("accepts an empty contexts array", () => {
    expect(validate(makeBucket({ contexts: [] })).isValid).toBe(true);
  });

  it("validates each context and rejects invalid context names", () => {
    const contexts = [
      { name: "valid", uuid: "" } as BucketContextDataObject,
      { name: "invalid name", uuid: "" } as BucketContextDataObject,
    ];

    const result = validate(makeBucket({ contexts }));

    expect(result.isValid).toBe(false);
    expect(result.messages).toContainEqual({
      field: "name",
      message:
        "Context name must be in the range of 1 and 20 characters without spaces.",
    });
  });

  it("rejects duplicated context names", () => {
    const contexts = [
      { name: "same", uuid: "" } as BucketContextDataObject,
      { name: "same", uuid: "" } as BucketContextDataObject,
    ];

    const result = validate(makeBucket({ contexts }));

    expect(result.isValid).toBe(false);
    expect(result.messages).toContainEqual({
      field: "name",
      message: "Duplicated Context Names are NOT allowed.",
    });
  });

  it("keeps the validate schema consistent with the specs", () => {
    expect(BucketDataObjectValidator.validateSchema.name.regexp).toBe(
      BucketDataObjectSpecs.metadata.name.validationRegexp,
    );
    expect(BucketDataObjectValidator.validateSchema.name.required).toBe(
      BucketDataObjectSpecs.metadata.name.validationRequired,
    );
  });
});

describe("BucketContextDataObject", () => {
  it("initializes with the expected defaults", () => {
    const context = new BucketContextDataObject();

    expect(context.name).toBe("");
    expect(context.uuid).toBe("");
  });

  it("accepts a valid context name", () => {
    const result = BucketContextDataObjectValidator.validateFunction(
      { name: "context-1" },
      BucketContextDataObjectValidator.validateSchema,
    );

    expect(result).toEqual({ isValid: true, messages: [] });
  });

  it("requires a context name without spaces", () => {
    const missing = BucketContextDataObjectValidator.validateFunction(
      { name: "" },
      BucketContextDataObjectValidator.validateSchema,
    );
    const withSpaces = BucketContextDataObjectValidator.validateFunction(
      { name: "bad name" },
      BucketContextDataObjectValidator.validateSchema,
    );

    expect(missing.isValid).toBe(false);
    expect(missing.messages[0].message).toBe("Context name is required.");
    expect(withSpaces.isValid).toBe(false);
  });

  it("exposes metadata specs", () => {
    expect(BucketContextDataObjectSpecs.metadata.name.label).toBe(
      "Context Name",
    );
    expect(BucketContextDataObjectSpecs.htmlDataObjectRender).toBeDefined();
  });
});
