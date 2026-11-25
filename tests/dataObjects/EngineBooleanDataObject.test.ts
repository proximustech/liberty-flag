import { EngineBooleanDataObjectValidator } from "../../dataObjects/EngineBooleanDataObject";

const validate = (value: any) =>
  EngineBooleanDataObjectValidator.validateFunction(
    { value },
    EngineBooleanDataObjectValidator.validateSchema,
  );

describe("EngineBooleanDataObjectValidator", () => {
  it.each(["true", "false"])("accepts %s", (value) => {
    expect(validate(value)).toEqual({ isValid: true, messages: [] });
  });

  it("requires a value", () => {
    const result = validate("");

    expect(result.isValid).toBe(false);
    expect(result.messages).toContainEqual({
      field: "value",
      message: "The value is required.",
    });
  });

  it("rejects values that are not true or false", () => {
    const result = validate("yes");

    expect(result.isValid).toBe(false);
    expect(result.messages).toContainEqual({
      field: "value",
      message: "value must be true or false",
    });
  });
});
