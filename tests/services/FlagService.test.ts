jest.mock("../../values/middlewares", () => ({
  exposedMiddlewareTargets: {
    FlagServiceCrudMiddleware: {
      beforeCreate: jest.fn((value: any) => value),
      beforeUpdate: jest.fn(async (value: any) => value),
      beforeDelete: jest.fn((value: any) => value),
    },
  },
}));

import {
  ExceptionDataBaseUnExpectedResult,
  ExceptionInvalidObject,
  ExceptionNotAuthorized,
} from "../../../../types/exceptions";
import { exposedMiddlewareTargets } from "../../values/middlewares";
import { FlagService } from "../../services/FlagService";
import {
  FlagContextDataObject,
  FlagDataObject,
} from "../../dataObjects/FlagDataObject";

const PREFIX = "liberty_flag";
const BUCKET_UUID = "b".repeat(24);
const FLAG_UUID = "f".repeat(24);
const CONTEXT_ONE = "1".repeat(24);
const CONTEXT_TWO = "2".repeat(24);
const mockFlagCrud = (exposedMiddlewareTargets as any)
  .FlagServiceCrudMiddleware;

const generalPermissions = [
  ["", "liberty_flag.flag", "read"],
  ["", "liberty_flag.flag", "write"],
];

const makeModel = () => ({
  create: jest.fn(),
  updateOne: jest.fn(),
  deleteByUuId: jest.fn(),
  deleteByBucketUuId: jest.fn(),
  deleteFromTags: jest.fn(),
  deleteFromContexts: jest.fn(),
  getByNameAndBucketUuid: jest.fn(),
  getByNameAndContextKey: jest.fn(),
  getByUuId: jest.fn(),
  getAll: jest.fn(),
  getCount: jest.fn(),
  getAllByBucketUuid: jest.fn(),
  getAllByContextUuid: jest.fn(),
  fieldValueExists: jest.fn(),
  dispose: jest.fn(),
});

const makeContext = (
  overrides: Partial<FlagContextDataObject> = {},
): FlagContextDataObject => {
  const context = new FlagContextDataObject();
  context.bucket_context_uuid = CONTEXT_ONE;
  context.engine = "boolean";
  context.engine_parameters = { boolean: { status: "true" } };
  return Object.assign(context, overrides);
};

const makeFlag = (overrides: Partial<FlagDataObject> = {}) => {
  const flag = new FlagDataObject();
  flag.uuid = FLAG_UUID;
  flag.bucket_uuid = BUCKET_UUID;
  flag.name = "valid-flag";
  flag.contexts = [];
  return Object.assign(flag, overrides);
};

const makeService = (
  model: any = makeModel(),
  permissions: any = generalPermissions,
) => new FlagService(model, PREFIX, permissions);

describe("FlagService", () => {
  describe("create", () => {
    it("rejects an invalid flag", async () => {
      const model = makeModel();
      const service = makeService(model);

      await expect(service.create(makeFlag({ name: "bad" }))).rejects.toThrow(
        ExceptionInvalidObject,
      );
      expect(model.create).not.toHaveBeenCalled();
    });

    it("rejects when the user cannot write", async () => {
      const model = makeModel();
      const service = makeService(model, [["", "liberty_flag.flag", "read"]]);

      await expect(service.create(makeFlag())).rejects.toThrow(
        ExceptionNotAuthorized,
      );
    });

    it("creates the flag through the middleware", async () => {
      const model = makeModel();
      model.create.mockResolvedValue(FLAG_UUID);
      const service = makeService(model);
      const flag = makeFlag();

      await expect(service.create(flag)).resolves.toBe(FLAG_UUID);

      expect(mockFlagCrud.beforeCreate).toHaveBeenCalledWith(flag);
      expect(model.create).toHaveBeenCalledWith(flag);
    });
  });

  describe("updateOne", () => {
    it("rejects an invalid flag", async () => {
      const service = makeService();

      await expect(
        service.updateOne(makeFlag({ name: "bad" })),
      ).rejects.toThrow(ExceptionInvalidObject);
    });

    it("rejects a user without flag or context write authority", async () => {
      const model = makeModel();
      const service = makeService(model, []);
      const oldFlag = makeFlag();

      await expect(service.updateOne(makeFlag(), oldFlag)).rejects.toThrow(
        ExceptionNotAuthorized,
      );
      expect(model.updateOne).not.toHaveBeenCalled();
    });

    it("updates using the provided old data and general write authority", async () => {
      const model = makeModel();
      const service = makeService(model);
      const oldFlag = makeFlag();
      model.getByUuId.mockResolvedValue(oldFlag);
      model.updateOne.mockResolvedValue(true);
      const newFlag = makeFlag({ description: "b".repeat(30) });

      await expect(service.updateOne(newFlag, oldFlag)).resolves.toBe(true);

      expect(model.getByNameAndBucketUuid).not.toHaveBeenCalled();
      expect(model.getByUuId).toHaveBeenCalledWith(FLAG_UUID);
      expect(mockFlagCrud.beforeUpdate).toHaveBeenCalledWith(newFlag);
      expect(model.updateOne).toHaveBeenCalledWith(newFlag);
    });

    it("looks up the old data when it is not provided", async () => {
      const model = makeModel();
      const service = makeService(model);
      const oldFlag = makeFlag();
      model.getByNameAndBucketUuid.mockResolvedValue(oldFlag);
      model.getByUuId.mockResolvedValue(oldFlag);
      model.updateOne.mockResolvedValue(true);

      await service.updateOne(makeFlag());

      expect(model.getByNameAndBucketUuid).toHaveBeenCalledWith(
        "valid-flag",
        BUCKET_UUID,
      );
    });

    it("allows a user with a specific flag write permission", async () => {
      const model = makeModel();
      const service = makeService(model, [
        ["", "liberty_flag.flag." + FLAG_UUID, "write"],
      ]);
      const oldFlag = makeFlag();
      model.getByUuId.mockResolvedValue(oldFlag);
      model.updateOne.mockResolvedValue(true);

      await expect(service.updateOne(makeFlag(), oldFlag)).resolves.toBe(true);
    });

    it("restores protected fields and only applies permitted contexts for context-only writers", async () => {
      const model = makeModel();
      const service = makeService(model, [
        [
          "",
          "liberty_flag.bucket." + BUCKET_UUID + ".context." + CONTEXT_ONE,
          "write",
        ],
      ]);
      const oldContextOne = makeContext({
        bucket_context_uuid: CONTEXT_ONE,
        engine: "string",
        engine_parameters: { string: { value: "a", configuration: "a|b" } },
      });
      const oldContextTwo = makeContext({
        bucket_context_uuid: CONTEXT_TWO,
        engine: "boolean",
        engine_parameters: { boolean: { status: "false" } },
      });
      const oldFlag = makeFlag({
        name: "old-flag",
        description: "o".repeat(30),
        tags: ["old-tag"],
        contexts: [oldContextOne, oldContextTwo],
      });
      model.getByUuId.mockResolvedValue(oldFlag);
      model.updateOne.mockResolvedValue(true);
      const submittedContextOne = makeContext({
        bucket_context_uuid: CONTEXT_ONE,
        engine: "string",
        engine_parameters: { string: { value: "b", configuration: "a|b" } },
      });
      const submittedContextTwo = makeContext({
        bucket_context_uuid: CONTEXT_TWO,
        engine: "boolean",
        engine_parameters: { boolean: { status: "true" } },
      });
      const submittedContextThree = makeContext({
        bucket_context_uuid: "3".repeat(24),
      });
      const newFlag = makeFlag({
        name: "hacked",
        description: "h".repeat(30),
        tags: ["hacked-tag"],
        contexts: [
          submittedContextOne,
          submittedContextTwo,
          submittedContextThree,
        ],
      });

      await expect(service.updateOne(newFlag, oldFlag)).resolves.toBe(true);

      expect(newFlag.name).toBe("old-flag");
      expect(newFlag.description).toBe("o".repeat(30));
      expect(newFlag.tags).toEqual(["old-tag"]);
      expect(newFlag.contexts).toHaveLength(2);
      expect(newFlag.contexts[0].bucket_context_uuid).toBe(CONTEXT_ONE);
      expect(newFlag.contexts[0].engine_parameters).toEqual({
        string: { value: "b", configuration: "a|b" },
      });
      expect(newFlag.contexts[1]).toBe(oldContextTwo);
      expect(model.updateOne).toHaveBeenCalledWith(newFlag);
    });
  });

  describe("updateFlagsContextConfig", () => {
    it("updates the requested context and returns true", async () => {
      const model = makeModel();
      const service = makeService(model);
      const contextKey = "c".repeat(24);
      const oldFlag = makeFlag({
        contexts: [
          makeContext({
            bucket_context_uuid: contextKey,
            engine: "boolean",
          }),
        ],
      });
      jest.spyOn(service, "getByNameAndContextKey").mockResolvedValue(oldFlag);
      const updateSpy = jest
        .spyOn(service, "updateOne")
        .mockResolvedValue(true);

      const result = await service.updateFlagsContextConfig(contextKey, [
        {
          flag_name: "valid-flag",
          engine: "numeric",
          engine_parameters: {
            numeric: { value: "5", min_value: "1", max_value: "10" },
          },
        },
      ]);

      expect(result).toBe(true);
      const updatedFlag = updateSpy.mock.calls[0][0] as FlagDataObject;
      expect(updatedFlag.contexts[0].engine).toBe("numeric");
      expect(updatedFlag.contexts[0].engine_parameters).toEqual({
        numeric: { value: "5", min_value: "1", max_value: "10" },
      });
    });

    it("returns false when the flag has no matching context", async () => {
      const service = makeService();
      const oldFlag = makeFlag({
        contexts: [makeContext({ bucket_context_uuid: "x".repeat(24) })],
      });
      jest.spyOn(service, "getByNameAndContextKey").mockResolvedValue(oldFlag);
      const updateSpy = jest.spyOn(service, "updateOne");

      const result = await service.updateFlagsContextConfig("c".repeat(24), [
        {
          flag_name: "valid-flag",
          engine: "boolean",
          engine_parameters: { boolean: { status: "true" } },
        },
      ]);

      expect(result).toBe(false);
      expect(updateSpy).not.toHaveBeenCalled();
    });

    it("throws when the database update fails", async () => {
      const service = makeService();
      const contextKey = "c".repeat(24);
      const oldFlag = makeFlag({
        contexts: [makeContext({ bucket_context_uuid: contextKey })],
      });
      jest.spyOn(service, "getByNameAndContextKey").mockResolvedValue(oldFlag);
      jest.spyOn(service, "updateOne").mockResolvedValue(false);

      await expect(
        service.updateFlagsContextConfig(contextKey, [
          {
            flag_name: "valid-flag",
            engine: "boolean",
            engine_parameters: { boolean: { status: "true" } },
          },
        ]),
      ).rejects.toThrow(ExceptionDataBaseUnExpectedResult);
    });
  });

  describe("delete operations", () => {
    it("deletes a flag when the user has general write access", async () => {
      const model = makeModel();
      model.deleteByUuId.mockResolvedValue(true);
      const service = makeService(model);

      await expect(service.deleteByUuId(FLAG_UUID)).resolves.toBe(true);

      expect(mockFlagCrud.beforeDelete).toHaveBeenCalledWith(FLAG_UUID);
      expect(model.deleteByUuId).toHaveBeenCalledWith(FLAG_UUID);
    });

    it("deletes a flag with a specific flag write permission", async () => {
      const model = makeModel();
      model.deleteByUuId.mockResolvedValue(true);
      const service = makeService(model, [
        ["", "liberty_flag.flag." + FLAG_UUID, "write"],
      ]);

      await expect(service.deleteByUuId(FLAG_UUID)).resolves.toBe(true);
    });

    it("rejects deleting without write access", async () => {
      const service = makeService(makeModel(), []);

      await expect(service.deleteByUuId(FLAG_UUID)).rejects.toThrow(
        ExceptionNotAuthorized,
      );
    });

    it("delegates bulk deletes when authorized", async () => {
      const model = makeModel();
      model.deleteByBucketUuId.mockResolvedValue(true);
      model.deleteFromTags.mockResolvedValue(true);
      model.deleteFromContexts.mockResolvedValue(true);
      const service = makeService(model);

      await expect(service.deleteByBucketUuId(BUCKET_UUID)).resolves.toBe(true);
      await expect(service.deleteFromTags("tag")).resolves.toBe(true);
      await expect(service.deleteFromContexts("context")).resolves.toBe(true);
    });

    it("rejects bulk deletes without write access", async () => {
      const service = makeService(makeModel(), []);

      await expect(service.deleteByBucketUuId(BUCKET_UUID)).rejects.toThrow(
        ExceptionNotAuthorized,
      );
      await expect(service.deleteFromTags("tag")).rejects.toThrow(
        ExceptionNotAuthorized,
      );
      await expect(service.deleteFromContexts("context")).rejects.toThrow(
        ExceptionNotAuthorized,
      );
    });
  });

  describe("read permissions", () => {
    it("getByNameAndBucketUuid allows general read", async () => {
      const model = makeModel();
      model.getByNameAndBucketUuid.mockResolvedValue(makeFlag());
      const service = makeService(model, [["", "liberty_flag.flag", "read"]]);

      await expect(
        service.getByNameAndBucketUuid("valid-flag", BUCKET_UUID),
      ).resolves.toBeInstanceOf(FlagDataObject);
    });

    it("getByNameAndBucketUuid allows the derived bucket permission element", async () => {
      const model = makeModel();
      model.getByNameAndBucketUuid.mockResolvedValue(makeFlag());
      const service = makeService(model, [
        ["", "liberty_flag.bucket.." + BUCKET_UUID, "read"],
      ]);

      await expect(
        service.getByNameAndBucketUuid("valid-flag", BUCKET_UUID),
      ).resolves.toBeDefined();
    });

    it("getByNameAndBucketUuid allows context level access", async () => {
      const model = makeModel();
      model.getByNameAndBucketUuid.mockResolvedValue(makeFlag());
      const service = makeService(model, [
        [
          "",
          "liberty_flag.bucket." + BUCKET_UUID + ".context." + CONTEXT_ONE,
          "read",
        ],
      ]);

      await expect(
        service.getByNameAndBucketUuid("valid-flag", BUCKET_UUID),
      ).resolves.toBeDefined();
    });

    it("getByNameAndBucketUuid rejects without permission", async () => {
      const service = makeService(makeModel(), []);

      await expect(
        service.getByNameAndBucketUuid("valid-flag", BUCKET_UUID),
      ).rejects.toThrow(ExceptionNotAuthorized);
    });

    it("getByNameAndContextKey requires read access", async () => {
      const model = makeModel();
      model.getByNameAndContextKey.mockResolvedValue(makeFlag());
      const service = makeService(model);

      await expect(
        service.getByNameAndContextKey("valid-flag", "context"),
      ).resolves.toBeInstanceOf(FlagDataObject);

      const denied = makeService(makeModel(), []);
      await expect(
        denied.getByNameAndContextKey("valid-flag", "context"),
      ).rejects.toThrow(ExceptionNotAuthorized);
    });

    it("getByUuId allows general read", async () => {
      const model = makeModel();
      model.getByUuId.mockResolvedValue(makeFlag());
      const service = makeService(model, [["", "liberty_flag.flag", "read"]]);

      await expect(service.getByUuId(FLAG_UUID)).resolves.toBeDefined();
    });

    it("getByUuId allows a specific flag permission", async () => {
      const model = makeModel();
      model.getByUuId.mockResolvedValue(makeFlag());
      const service = makeService(model, [
        ["", "liberty_flag.flag." + FLAG_UUID, "read"],
      ]);

      await expect(service.getByUuId(FLAG_UUID)).resolves.toBeDefined();
    });

    it("getByUuId allows context level access", async () => {
      const model = makeModel();
      model.getByUuId.mockResolvedValue(makeFlag());
      const service = makeService(model, [
        [
          "",
          "liberty_flag.bucket." + BUCKET_UUID + ".context." + CONTEXT_ONE,
          "read",
        ],
      ]);

      await expect(service.getByUuId(FLAG_UUID)).resolves.toBeDefined();
    });

    it("getByUuId falls back to the derived bucket permission element", async () => {
      const model = makeModel();
      model.getByUuId.mockResolvedValue(makeFlag());
      const service = makeService(model, [
        ["", "liberty_flag.bucket.." + BUCKET_UUID, "read"],
      ]);

      await expect(service.getByUuId(FLAG_UUID)).resolves.toBeDefined();
      expect(model.getByUuId).toHaveBeenCalledWith(FLAG_UUID);
    });

    it("getByUuId rejects when no permission matches the flag or bucket", async () => {
      const model = makeModel();
      model.getByUuId.mockResolvedValue(makeFlag());
      const service = makeService(model, []);

      await expect(service.getByUuId(FLAG_UUID)).rejects.toThrow(
        ExceptionNotAuthorized,
      );
    });

    it("getAll allows general read, uuid filters, bucket filters and specific access", async () => {
      const model = makeModel();
      model.getAll.mockResolvedValue([makeFlag()]);
      const general = makeService(model, [["", "liberty_flag.flag", "read"]]);
      const noRead = makeService(model, []);
      const bucketAccess = makeService(model, [
        ["", "liberty_flag.flag." + FLAG_UUID, "read"],
      ]);

      await expect(general.getAll({})).resolves.toHaveLength(1);
      await expect(noRead.getAll({ uuid: FLAG_UUID })).resolves.toHaveLength(1);
      await expect(bucketAccess.getAll({})).resolves.toHaveLength(1);
      await expect(
        makeService(model, [
          ["", "liberty_flag.bucket." + BUCKET_UUID, "read"],
        ]).getAll({ bucket_uuid: BUCKET_UUID }),
      ).resolves.toHaveLength(1);
      await expect(noRead.getAll({})).rejects.toThrow(ExceptionNotAuthorized);
    });

    it("getCount follows the same access rules as getAll", async () => {
      const model = makeModel();
      model.getCount.mockResolvedValue(2);
      const general = makeService(model, [["", "liberty_flag.flag", "read"]]);
      const noRead = makeService(model, []);

      await expect(general.getCount({})).resolves.toBe(2);
      await expect(noRead.getCount({ uuid: FLAG_UUID })).resolves.toBe(2);
      await expect(noRead.getCount({})).rejects.toThrow(ExceptionNotAuthorized);
    });

    it("getAllByBucketUuid and getAllByContextUuid require read access", async () => {
      const model = makeModel();
      model.getAllByBucketUuid.mockResolvedValue([makeFlag()]);
      model.getAllByContextUuid.mockResolvedValue([makeFlag()]);
      const service = makeService(model);

      await expect(
        service.getAllByBucketUuid(BUCKET_UUID),
      ).resolves.toHaveLength(1);
      await expect(
        service.getAllByContextUuid("context"),
      ).resolves.toHaveLength(1);

      const denied = makeService(makeModel(), []);
      await expect(denied.getAllByBucketUuid(BUCKET_UUID)).rejects.toThrow(
        ExceptionNotAuthorized,
      );
      await expect(denied.getAllByContextUuid("context")).rejects.toThrow(
        ExceptionNotAuthorized,
      );
    });

    it("fieldValueExists requires read access", async () => {
      const model = makeModel();
      model.fieldValueExists.mockResolvedValue(true);
      const service = makeService(model);

      await expect(
        service.fieldValueExists(BUCKET_UUID, FLAG_UUID, "name", "value"),
      ).resolves.toBe(true);

      const denied = makeService(makeModel(), []);
      await expect(
        denied.fieldValueExists(BUCKET_UUID, FLAG_UUID, "name", "value"),
      ).rejects.toThrow(ExceptionNotAuthorized);
    });
  });

  it("dispose disposes the model", async () => {
    const model = makeModel();
    const service = makeService(model);

    await service.dispose();

    expect(model.dispose).toHaveBeenCalledTimes(1);
  });
});
