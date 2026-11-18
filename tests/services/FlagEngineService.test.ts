import { FlagEngineService } from "../../services/FlagEngineService";
import { FlagContextDataObject } from "../../dataObjects/FlagDataObject";

const makeContext = (engine: string, engineParameters: any) => {
  const context = new FlagContextDataObject();
  context.engine = engine;
  context.engine_parameters = engineParameters;
  return context;
};

describe("FlagEngineService", () => {
  it("returns the string engine value", () => {
    expect(
      FlagEngineService.getValueFromContext(
        makeContext("string", { string: { value: "bank" } }),
      ),
    ).toBe("bank");
  });

  it("returns the numeric engine value", () => {
    expect(
      FlagEngineService.getValueFromContext(
        makeContext("numeric", { numeric: { value: "42" } }),
      ),
    ).toBe("42");
  });

  it("returns the boolean engine status", () => {
    expect(
      FlagEngineService.getValueFromContext(
        makeContext("boolean", { boolean: { status: true } }),
      ),
    ).toBe(true);
  });

  it("returns undefined for multivariate engines", () => {
    expect(
      FlagEngineService.getValueFromContext(
        makeContext("boolean_conditioned_true", {
          boolean_conditioned_true: { conditions: [] },
        }),
      ),
    ).toBeUndefined();
  });
});
