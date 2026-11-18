import {
  TagDataObject,
  TagDataObjectValidator,
  TagDataObjectSpecs,
} from "../../dataObjects/TagDataObject";

const makeTag = (overrides: Partial<TagDataObject> = {}) => {
  const tag = new TagDataObject();
  tag.name = "valid-tag";
  tag.description = "a".repeat(30);
  return Object.assign(tag, overrides);
};

const validate = (tag: TagDataObject) =>
  TagDataObjectValidator.validateFunction(
    tag,
    TagDataObjectValidator.validateSchema,
  );

describe("TagDataObject", () => {
  it("initializes with the expected defaults", () => {
    const tag = new TagDataObject();

    expect(tag._id).toBe("");
    expect(tag.uuid).toBe("");
    expect(tag.name).toBe("");
    expect(tag.description).toBe("");
  });

  it("exposes metadata specs for the form renderer", () => {
    expect(TagDataObjectSpecs.metadata.name.label).toBe("Tag Name");
    expect(TagDataObjectSpecs.metadata.description.inputType).toBe("text_area");
    expect(TagDataObjectSpecs.htmlDataObjectRender).toBeDefined();
    expect(TagDataObjectSpecs.htmlDataObjectFieldRender).toBeDefined();
  });

  it("accepts a valid tag", () => {
    expect(validate(makeTag())).toEqual({ isValid: true, messages: [] });
  });

  it("requires a name and rejects spaces", () => {
    expect(validate(makeTag({ name: "" })).messages).toContainEqual({
      field: "name",
      message: "Tag name is required.",
    });
    expect(validate(makeTag({ name: "bad tag" })).isValid).toBe(false);
  });

  it("enforces the 5 to 30 characters name range", () => {
    expect(validate(makeTag({ name: "tag" })).isValid).toBe(false);
    expect(validate(makeTag({ name: "t".repeat(5) })).isValid).toBe(true);
    expect(validate(makeTag({ name: "t".repeat(30) })).isValid).toBe(true);
    expect(validate(makeTag({ name: "t".repeat(31) })).isValid).toBe(false);
  });

  it("enforces the optional description range", () => {
    expect(validate(makeTag({ description: "" })).isValid).toBe(true);
    expect(validate(makeTag({ description: "a".repeat(29) })).isValid).toBe(
      false,
    );
    expect(validate(makeTag({ description: "a".repeat(30) })).isValid).toBe(
      true,
    );
    expect(validate(makeTag({ description: "a".repeat(201) })).isValid).toBe(
      false,
    );
  });

  it("only accepts an empty or 24 character uuid", () => {
    expect(validate(makeTag({ uuid: "" })).isValid).toBe(true);
    expect(validate(makeTag({ uuid: "a".repeat(24) })).isValid).toBe(true);
    expect(validate(makeTag({ uuid: "a".repeat(22) })).isValid).toBe(false);
  });

  it("rejects special characters", () => {
    const result = validate(makeTag({ name: "tag<name" }));

    expect(result.isValid).toBe(false);
    expect(result.messages[0].message).toBe("Especial character NOT allowed.");
  });
});
