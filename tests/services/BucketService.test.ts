jest.mock("../../values/middlewares", () => ({
  exposedMiddlewareTargets: {
    BucketServiceCrudMiddleware: {
      beforeCreate: jest.fn((value: any) => value),
      beforeUpdate: jest.fn(async (value: any) => value),
      beforeDelete: jest.fn((value: any) => value),
    },
  },
}));

import {
  ExceptionInvalidObject,
  ExceptionNotAuthorized,
} from "../../../../types/exceptions";
import { exposedMiddlewareTargets } from "../../values/middlewares";
import { BucketService } from "../../services/BucketService";
import {
  BucketContextDataObject,
  BucketDataObject,
} from "../../dataObjects/BucketDataObject";

const PREFIX = "liberty_flag";
const BUCKET_UUID = "b".repeat(24);
const mockBucketCrud = (exposedMiddlewareTargets as any)
  .BucketServiceCrudMiddleware;

const readWriteBucketPermissions = [
  ["", "liberty_flag.bucket", "read"],
  ["", "liberty_flag.bucket", "write"],
  ["", "liberty_flag.flag", "write"],
];

const makeModel = () => ({
  create: jest.fn(),
  updateOne: jest.fn(),
  deleteByUuId: jest.fn(),
  deleteFromTags: jest.fn(),
  getByUuId: jest.fn(),
  getAll: jest.fn(),
  getCount: jest.fn(),
  fieldValueExists: jest.fn(),
  dispose: jest.fn(),
});

const makeFlagService = () => ({
  deleteByBucketUuId: jest.fn(),
  deleteFromContexts: jest.fn(),
});

const makeBucket = (overrides: Partial<BucketDataObject> = {}) => {
  const bucket = new BucketDataObject();
  bucket.uuid = BUCKET_UUID;
  bucket.name = "valid-bucket";
  return Object.assign(bucket, overrides);
};

const makeContext = (name = "context", uuid = "") => {
  const context = new BucketContextDataObject();
  context.name = name;
  context.uuid = uuid;
  return context;
};

const makeService = (
  model: any = makeModel(),
  flagService: any = makeFlagService(),
  permissions: any = readWriteBucketPermissions,
) => new BucketService(model, flagService, PREFIX, permissions);

describe("BucketService", () => {
  describe("create", () => {
    it("rejects an invalid bucket before touching the model", async () => {
      const model = makeModel();
      const service = makeService(model);

      await expect(service.create(makeBucket({ name: "bad" }))).rejects.toThrow(
        ExceptionInvalidObject,
      );
      expect(model.create).not.toHaveBeenCalled();
    });

    it("rejects when the user cannot write", async () => {
      const model = makeModel();
      const service = makeService(model, makeFlagService(), [
        ["", "liberty_flag.bucket", "read"],
      ]);

      await expect(service.create(makeBucket())).rejects.toThrow(
        ExceptionNotAuthorized,
      );
      expect(model.create).not.toHaveBeenCalled();
    });

    it("assigns uuids to new contexts and creates the bucket", async () => {
      const model = makeModel();
      model.create.mockResolvedValue(BUCKET_UUID);
      const service = makeService(model);
      const bucket = makeBucket({
        contexts: [makeContext("one"), makeContext("two")],
      });

      await expect(service.create(bucket)).resolves.toBe(BUCKET_UUID);

      expect(bucket.contexts[0].uuid).toHaveLength(24);
      expect(bucket.contexts[1].uuid).toHaveLength(24);
      expect(bucket.contexts[0].uuid).not.toBe(bucket.contexts[1].uuid);
      expect(mockBucketCrud.beforeCreate).toHaveBeenCalledWith(bucket);
      expect(model.create).toHaveBeenCalledWith(bucket);
    });

    it("preserves existing context uuids", async () => {
      const model = makeModel();
      model.create.mockResolvedValue(BUCKET_UUID);
      const service = makeService(model);
      const existingUuid = "e".repeat(24);
      const bucket = makeBucket({
        contexts: [makeContext("one", existingUuid)],
      });

      await service.create(bucket);

      expect(bucket.contexts[0].uuid).toBe(existingUuid);
    });
  });

  describe("updateOne", () => {
    it("rejects an invalid bucket", async () => {
      const service = makeService();

      await expect(
        service.updateOne(makeBucket({ name: "bad" })),
      ).rejects.toThrow(ExceptionInvalidObject);
    });

    it("updates the bucket, assigns new context uuids and removes deleted contexts", async () => {
      const model = makeModel();
      const flagService = makeFlagService();
      const service = makeService(model, flagService);
      const keptContext = makeContext("kept", "c".repeat(24));
      const removedContext = makeContext("removed", "d".repeat(24));
      model.getByUuId.mockResolvedValue(
        makeBucket({ contexts: [keptContext, removedContext] }),
      );
      model.updateOne.mockResolvedValue(true);
      const submitted = makeBucket({
        contexts: [makeContext("kept", keptContext.uuid), makeContext("new")],
      });

      await expect(service.updateOne(submitted)).resolves.toBe(true);

      expect(flagService.deleteFromContexts).toHaveBeenCalledWith(
        removedContext.uuid,
      );
      expect(submitted.contexts[1].uuid).toHaveLength(24);
      expect(mockBucketCrud.beforeUpdate).toHaveBeenCalledWith(submitted);
      expect(model.updateOne).toHaveBeenCalledWith(submitted);
    });

    it("allows a user with a specific bucket write and flag write", async () => {
      const model = makeModel();
      const service = makeService(model, makeFlagService(), [
        ["", "liberty_flag.bucket", "read"],
        ["", "liberty_flag.flag", "write"],
        ["", "liberty_flag.bucket." + BUCKET_UUID, "write"],
      ]);
      model.getByUuId.mockResolvedValue(makeBucket({ contexts: [] }));
      model.updateOne.mockResolvedValue(true);

      await expect(
        service.updateOne(makeBucket({ contexts: [] })),
      ).resolves.toBe(true);
    });

    it("rejects a user without write authority", async () => {
      const model = makeModel();
      const service = makeService(model, makeFlagService(), [
        ["", "liberty_flag.bucket", "read"],
      ]);
      model.getByUuId.mockResolvedValue(makeBucket({ contexts: [] }));

      await expect(
        service.updateOne(makeBucket({ contexts: [] })),
      ).rejects.toThrow(ExceptionNotAuthorized);
    });
  });

  describe("delete operations", () => {
    it("deletes flags then the bucket when authorized", async () => {
      const model = makeModel();
      const flagService = makeFlagService();
      flagService.deleteByBucketUuId.mockResolvedValue(true);
      model.deleteByUuId.mockResolvedValue(true);
      const service = makeService(model, flagService);

      await expect(service.deleteByUuId(BUCKET_UUID)).resolves.toBe(true);

      expect(flagService.deleteByBucketUuId).toHaveBeenCalledWith(BUCKET_UUID);
      expect(mockBucketCrud.beforeDelete).toHaveBeenCalledWith(BUCKET_UUID);
      expect(model.deleteByUuId).toHaveBeenCalledWith(BUCKET_UUID);
    });

    it("does not delete the bucket when flag deletion fails", async () => {
      const model = makeModel();
      const flagService = makeFlagService();
      flagService.deleteByBucketUuId.mockResolvedValue(false);
      const service = makeService(model, flagService);

      await expect(service.deleteByUuId(BUCKET_UUID)).resolves.toBe(false);

      expect(model.deleteByUuId).not.toHaveBeenCalled();
    });

    it("rejects deleting without write permission", async () => {
      const service = makeService(makeModel(), makeFlagService(), []);

      await expect(service.deleteByUuId(BUCKET_UUID)).rejects.toThrow(
        ExceptionNotAuthorized,
      );
    });

    it("deletes a tag when authorized", async () => {
      const model = makeModel();
      model.deleteFromTags.mockResolvedValue(true);
      const service = makeService(model);

      await expect(service.deleteFromTags("tag")).resolves.toBe(true);
      expect(model.deleteFromTags).toHaveBeenCalledWith("tag");
    });

    it("rejects deleting a tag without write permission", async () => {
      const service = makeService(makeModel(), makeFlagService(), []);

      await expect(service.deleteFromTags("tag")).rejects.toThrow(
        ExceptionNotAuthorized,
      );
    });
  });

  describe("read permissions", () => {
    it("getByUuId allows general read", async () => {
      const model = makeModel();
      model.getByUuId.mockResolvedValue(makeBucket());
      const service = makeService(model, makeFlagService(), [
        ["", "liberty_flag.bucket", "read"],
      ]);

      await expect(service.getByUuId(BUCKET_UUID)).resolves.toBeInstanceOf(
        BucketDataObject,
      );
    });

    it("getByUuId allows a specific bucket permission", async () => {
      const model = makeModel();
      model.getByUuId.mockResolvedValue(makeBucket());
      const service = makeService(model, makeFlagService(), [
        ["", "liberty_flag.bucket." + BUCKET_UUID, "read"],
      ]);

      await expect(service.getByUuId(BUCKET_UUID)).resolves.toBeDefined();
    });

    it("getByUuId allows a context level permission", async () => {
      const model = makeModel();
      model.getByUuId.mockResolvedValue(makeBucket());
      const service = makeService(model, makeFlagService(), [
        ["", "liberty_flag.bucket." + BUCKET_UUID + ".context." + "c", "read"],
      ]);

      await expect(service.getByUuId(BUCKET_UUID)).resolves.toBeDefined();
    });

    it("getByUuId allows any flag level permission", async () => {
      const model = makeModel();
      model.getByUuId.mockResolvedValue(makeBucket());
      const service = makeService(model, makeFlagService(), [
        ["", "liberty_flag.flag.specific", "read"],
      ]);

      await expect(service.getByUuId(BUCKET_UUID)).resolves.toBeDefined();
    });

    it("getByUuId rejects without any permission", async () => {
      const service = makeService(makeModel(), makeFlagService(), []);

      await expect(service.getByUuId(BUCKET_UUID)).rejects.toThrow(
        ExceptionNotAuthorized,
      );
    });

    it("getAll requires read access or a uuid filter", async () => {
      const model = makeModel();
      model.getAll.mockResolvedValue([makeBucket()]);
      const service = makeService(model, makeFlagService(), []);

      await expect(service.getAll({ uuid: BUCKET_UUID })).resolves.toHaveLength(
        1,
      );
      await expect(service.getAll({})).rejects.toThrow(ExceptionNotAuthorized);
    });

    it("getCount requires read access or a uuid filter", async () => {
      const model = makeModel();
      model.getCount.mockResolvedValue(4);
      const service = makeService(model, makeFlagService(), []);

      await expect(service.getCount({ uuid: BUCKET_UUID })).resolves.toBe(4);
      await expect(service.getCount({})).rejects.toThrow(
        ExceptionNotAuthorized,
      );
    });

    it("fieldValueExists requires read access", async () => {
      const model = makeModel();
      model.fieldValueExists.mockResolvedValue(true);
      const service = makeService(model, makeFlagService(), [
        ["", "liberty_flag.bucket", "read"],
      ]);

      await expect(
        service.fieldValueExists(BUCKET_UUID, "name", "value"),
      ).resolves.toBe(true);
    });

    it("fieldValueExists rejects without read access", async () => {
      const service = makeService(makeModel(), makeFlagService(), []);

      await expect(
        service.fieldValueExists(BUCKET_UUID, "name", "value"),
      ).rejects.toThrow(ExceptionNotAuthorized);
    });
  });

  it("dispose disposes the model", async () => {
    const model = makeModel();
    const service = makeService(model);

    await service.dispose();

    expect(model.dispose).toHaveBeenCalledTimes(1);
  });

  it("getUuidMapFromContextsList maps uuid to name", () => {
    const map = BucketService.getUuidMapFromContextsList([
      { name: "one", uuid: "1" } as any,
      { name: "two", uuid: "2" } as any,
    ]);

    expect(map.get("1")).toBe("one");
    expect(map.get("2")).toBe("two");
  });

  it("getUuidMapFromList maps bucket uuid to name", () => {
    const service = makeService();
    const map = service.getUuidMapFromList([makeBucket()]);

    expect(map.get(BUCKET_UUID)).toBe("valid-bucket");
  });
});
