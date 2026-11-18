import { EngineBooleanDataObjectValidator } from "../../dataObjects/EngineBooleanDataObject";

const validate = (status: any) =>
  EngineBooleanDataObjectValidator.validateFunction(
    { status },
    EngineBooleanDataObjectValidator.validateSchema,
  );

describe("EngineBooleanDataObjectValidator", () => {
  it.each(["true", "false"])("accepts %s", (status) => {
    expect(validate(status)).toEqual({ isValid: true, messages: [] });
  });

  it("requires a status", () => {
    const result = validate("");

    expect(result.isValid).toBe(false);
    expect(result.messages).toContainEqual({
      field: "status",
      message: "The status is required.",
    });
  });

  it("rejects values that are not true or false", () => {
    const result = validate("yes");

    expect(result.isValid).toBe(false);
    expect(result.messages).toContainEqual({
      field: "status",
      message: "Status must be true or false",
    });
  });
});
