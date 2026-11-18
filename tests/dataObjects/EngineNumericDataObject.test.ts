import { EngineNumericDataObjectValidator } from "../../dataObjects/EngineNumericDataObject";

const validate = (data: any) =>
  EngineNumericDataObjectValidator.validateFunction(
    data,
    EngineNumericDataObjectValidator.validateSchema,
    EngineNumericDataObjectValidator.extraValidateFunction,
  );

describe("EngineNumericDataObjectValidator", () => {
  it("accepts a value within the min and max range", () => {
    expect(validate({ value: "5", min_value: "1", max_value: "10" })).toEqual({
      isValid: true,
      messages: [],
    });
  });

  it("accepts the exact boundaries", () => {
    expect(
      validate({ value: "1", min_value: "1", max_value: "10" }).isValid,
    ).toBe(true);
    expect(
      validate({ value: "10", min_value: "1", max_value: "10" }).isValid,
    ).toBe(true);
  });

  it("requires every field", () => {
    const result = validate({ value: "", min_value: "", max_value: "" });

    expect(result.isValid).toBe(false);
    expect(result.messages).toContainEqual({
      field: "value",
      message: "The numeric value is required.",
    });
    expect(result.messages).toContainEqual({
      field: "min_value",
      message: "The MIN numeric value is required.",
    });
    expect(result.messages).toContainEqual({
      field: "max_value",
      message: "The MAX numeric value is required.",
    });
  });

  it("rejects non numeric values", () => {
    const result = validate({
      value: "five",
      min_value: "1",
      max_value: "10",
    });

    expect(result.isValid).toBe(false);
    expect(result.messages).toContainEqual({
      field: "value",
      message: "The numeric value MUST be a number",
    });
  });

  it("rejects values outside the min and max range", () => {
    expect(
      validate({ value: "0", min_value: "1", max_value: "10" }).isValid,
    ).toBe(false);
    expect(
      validate({ value: "11", min_value: "1", max_value: "10" }).isValid,
    ).toBe(false);
  });

  it("returns the range message from the extra validator", () => {
    const result = EngineNumericDataObjectValidator.extraValidateFunction({
      value: "50",
      min_value: "1",
      max_value: "10",
    });

    expect(result).toEqual({
      isValid: false,
      messages: [
        {
          field: "Engine numeric configuration",
          message:
            "The numeric value MUST to be between the min and max value range.",
        },
      ],
    });
  });
});
