import { DataObjectValidateFunction } from "../../../services/dataObjectValidateService";

export const EngineBooleanDataObjectValidator: any = {
  validateSchema: {
    value: {
      regexp: "^true|false$",
      message: "value must be true or false",
      required: true,
      requiredMessage: "The value is required.",
    },
  },

  validateFunction: DataObjectValidateFunction,
};
