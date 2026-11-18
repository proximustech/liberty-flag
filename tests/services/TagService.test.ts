import {
  ExceptionInvalidObject,
  ExceptionNotAuthorized,
} from "../../../../types/exceptions";
import { TagService } from "../../services/TagService";
import { TagDataObject } from "../../dataObjects/TagDataObject";

const PREFIX = "liberty_flag";
const TAG_UUID = "a".repeat(24);

const generalPermissions = [
  ["", "liberty_flag.tag", "read"],
  ["", "liberty_flag.tag", "write"],
];

const makeModel = () => ({
  create: jest.fn(),
  updateOne: jest.fn(),
  deleteByUuId: jest.fn(),
  getByUuId: jest.fn(),
  getAll: jest.fn(),
  getCount: jest.fn(),
  fieldValueExists: jest.fn(),
  dispose: jest.fn(),
});

const makeFlagService = () => ({ deleteFromTags: jest.fn() });
const makeBucketService = () => ({ deleteFromTags: jest.fn() });

const makeTag = (overrides: Partial<TagDataObject> = {}) => {
  const tag = new TagDataObject();
  tag.uuid = TAG_UUID;
  tag.name = "valid-tag";
  return Object.assign(tag, overrides);
};

const makeService = (
  model: any = makeModel(),
  flagService: any = makeFlagService(),
  bucketService: any = makeBucketService(),
  permissions: any = generalPermissions,
) => new TagService(model, flagService, bucketService, PREFIX, permissions);

describe("TagService", () => {
  describe("create", () => {
    it("rejects an invalid tag", async () => {
      const model = makeModel();
      const service = makeService(model);

      await expect(service.create(makeTag({ name: "bad" }))).rejects.toThrow(
        ExceptionInvalidObject,
      );
      expect(model.create).not.toHaveBeenCalled();
    });

    it("rejects when the user cannot write", async () => {
      const model = makeModel();
      const service = makeService(
        model,
        makeFlagService(),
        makeBucketService(),
        [["", "liberty_flag.tag", "read"]],
      );

      await expect(service.create(makeTag())).rejects.toThrow(
        ExceptionNotAuthorized,
      );
    });

    it("creates the tag", async () => {
      const model = makeModel();
      model.create.mockResolvedValue(TAG_UUID);
      const service = makeService(model);
      const tag = makeTag();

      await expect(service.create(tag)).resolves.toBe(TAG_UUID);
      expect(model.create).toHaveBeenCalledWith(tag);
    });
  });

  describe("updateOne", () => {
    it("rejects an invalid tag", async () => {
      const service = makeService();

      await expect(service.updateOne(makeTag({ name: "bad" }))).rejects.toThrow(
        ExceptionInvalidObject,
      );
    });

    it("rejects when the user cannot write", async () => {
      const service = makeService(
        makeModel(),
        makeFlagService(),
        makeBucketService(),
        [["", "liberty_flag.tag", "read"]],
      );

      await expect(service.updateOne(makeTag())).rejects.toThrow(
        ExceptionNotAuthorized,
      );
    });

    it("updates the tag", async () => {
      const model = makeModel();
      model.updateOne.mockResolvedValue(true);
      const service = makeService(model);

      await expect(service.updateOne(makeTag())).resolves.toBe(true);
    });
  });

  describe("deleteByUuId", () => {
    it("deletes the tag only after cleaning buckets and flags", async () => {
      const model = makeModel();
      const flagService = makeFlagService();
      const bucketService = makeBucketService();
      bucketService.deleteFromTags.mockResolvedValue(true);
      flagService.deleteFromTags.mockResolvedValue(true);
      model.deleteByUuId.mockResolvedValue(true);
      const service = makeService(model, flagService, bucketService);

      await expect(service.deleteByUuId(TAG_UUID)).resolves.toBe(true);

      expect(bucketService.deleteFromTags).toHaveBeenCalledWith(TAG_UUID);
      expect(flagService.deleteFromTags).toHaveBeenCalledWith(TAG_UUID);
      expect(model.deleteByUuId).toHaveBeenCalledWith(TAG_UUID);
    });

    it("stops when bucket cleanup fails", async () => {
      const model = makeModel();
      const flagService = makeFlagService();
      const bucketService = makeBucketService();
      bucketService.deleteFromTags.mockResolvedValue(false);
      const service = makeService(model, flagService, bucketService);

      await expect(service.deleteByUuId(TAG_UUID)).resolves.toBe(false);

      expect(flagService.deleteFromTags).not.toHaveBeenCalled();
      expect(model.deleteByUuId).not.toHaveBeenCalled();
    });

    it("stops when flag cleanup fails", async () => {
      const model = makeModel();
      const flagService = makeFlagService();
      const bucketService = makeBucketService();
      bucketService.deleteFromTags.mockResolvedValue(true);
      flagService.deleteFromTags.mockResolvedValue(false);
      const service = makeService(model, flagService, bucketService);

      await expect(service.deleteByUuId(TAG_UUID)).resolves.toBe(false);

      expect(model.deleteByUuId).not.toHaveBeenCalled();
    });

    it("rejects when the user cannot write", async () => {
      const service = makeService(
        makeModel(),
        makeFlagService(),
        makeBucketService(),
        [],
      );

      await expect(service.deleteByUuId(TAG_UUID)).rejects.toThrow(
        ExceptionNotAuthorized,
      );
    });
  });

  describe("read operations", () => {
    it("getByUuId requires read access", async () => {
      const model = makeModel();
      model.getByUuId.mockResolvedValue(makeTag());
      const service = makeService(model);

      await expect(service.getByUuId(TAG_UUID)).resolves.toBeInstanceOf(
        TagDataObject,
      );

      const denied = makeService(
        makeModel(),
        makeFlagService(),
        makeBucketService(),
        [],
      );
      await expect(denied.getByUuId(TAG_UUID)).rejects.toThrow(
        ExceptionNotAuthorized,
      );
    });

    it("getAll requires read access", async () => {
      const model = makeModel();
      model.getAll.mockResolvedValue([makeTag()]);
      const service = makeService(model);

      await expect(service.getAll({}, 10, 0)).resolves.toHaveLength(1);

      const denied = makeService(
        makeModel(),
        makeFlagService(),
        makeBucketService(),
        [],
      );
      await expect(denied.getAll()).rejects.toThrow(ExceptionNotAuthorized);
    });

    it("getCount requires read access", async () => {
      const model = makeModel();
      model.getCount.mockResolvedValue(6);
      const service = makeService(model);

      await expect(service.getCount({})).resolves.toBe(6);

      const denied = makeService(
        makeModel(),
        makeFlagService(),
        makeBucketService(),
        [],
      );
      await expect(denied.getCount()).rejects.toThrow(ExceptionNotAuthorized);
    });

    it("fieldValueExists requires read access", async () => {
      const model = makeModel();
      model.fieldValueExists.mockResolvedValue(true);
      const service = makeService(model);

      await expect(
        service.fieldValueExists(TAG_UUID, "name", "value"),
      ).resolves.toBe(true);

      const denied = makeService(
        makeModel(),
        makeFlagService(),
        makeBucketService(),
        [],
      );
      await expect(
        denied.fieldValueExists(TAG_UUID, "name", "value"),
      ).rejects.toThrow(ExceptionNotAuthorized);
    });
  });

  it("dispose disposes the model", async () => {
    const model = makeModel();
    const service = makeService(model);

    await service.dispose();

    expect(model.dispose).toHaveBeenCalledTimes(1);
  });

  it("getUuidMapFromList maps tag uuid to name", () => {
    const service = makeService();

    const map = service.getUuidMapFromList([makeTag()]);

    expect(map.get(TAG_UUID)).toBe("valid-tag");
  });
});
