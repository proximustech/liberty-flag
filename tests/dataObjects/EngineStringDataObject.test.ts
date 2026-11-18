import { EngineStringDataObjectValidator } from "../../dataObjects/EngineStringDataObject";

const validate = (data: any) =>
  EngineStringDataObjectValidator.validateFunction(
    data,
    EngineStringDataObjectValidator.validateSchema,
    EngineStringDataObjectValidator.extraValidateFunction,
  );

describe("EngineStringDataObjectValidator", () => {
  it("accepts a value that belongs to the configuration options", () => {
    expect(
      validate({ value: "bank", configuration: "bank|health|travel" }),
    ).toEqual({ isValid: true, messages: [] });
  });

  it("requires the value and configuration fields", () => {
    const result = validate({ value: "", configuration: "" });

    expect(result.isValid).toBe(false);
    expect(result.messages).toContainEqual({
      field: "value",
      message:
        "The String Engine selected option value is required without spaces.",
    });
    expect(result.messages).toContainEqual({
      field: "configuration",
      message: "The value configuration is required.",
    });
  });

  it("rejects values with spaces", () => {
    expect(
      validate({ value: "two words", configuration: "two words|other" })
        .isValid,
    ).toBe(false);
  });

  it("rejects a value that is not one of the configured options", () => {
    const result = validate({
      value: "bank",
      configuration: "health|travel",
    });

    expect(result.isValid).toBe(false);
    expect(result.messages).toContainEqual({
      field: "Engine string configuration",
      message:
        "The string selected value MUST be one of the options in configuration.",
    });
  });

  it("supports a single option configuration", () => {
    expect(validate({ value: "only", configuration: "only" }).isValid).toBe(
      true,
    );
  });

  it("returns the configuration message from the extra validator", () => {
    const result = EngineStringDataObjectValidator.extraValidateFunction({
      value: "missing",
      configuration: "a|b|c",
    });

    expect(result).toEqual({
      isValid: false,
      messages: [
        {
          field: "Engine string configuration",
          message:
            "The string selected value MUST be one of the options in configuration.",
        },
      ],
    });
  });
});
