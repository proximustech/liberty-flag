import { FlagContextDataObject } from "../dataObjects/FlagDataObject";

export class FlagEngineService {
  static getValueFromContext(contextConfiguration: FlagContextDataObject) {
    if (contextConfiguration.engine === "string") {
      return contextConfiguration.engine_parameters.string.value;
    } else if (contextConfiguration.engine === "numeric") {
      return contextConfiguration.engine_parameters.numeric.value;
    } else if (contextConfiguration.engine === "boolean") {
      return contextConfiguration.engine_parameters.boolean.status;
    }
  }
}
