import { FlagModel } from "../../models/FlagModel";
import { FlagDataObject } from "../../dataObjects/FlagDataObject";
import { ExceptionRecordAlreadyExists } from "../../../../types/exceptions";
import {
  createCursor,
  createFakeCollection,
  createModel,
} from "../helpers/fakeCollection";

const makeFlag = (overrides: Partial<FlagDataObject> = {}) => {
  const flag = new FlagDataObject();
  flag.name = "valid-flag";
  flag.bucket_uuid = "b".repeat(24);
  return Object.assign(flag, overrides);
};

describe("FlagModel", () => {
  let collection: any;
  let model: any;

  beforeEach(() => {
    collection = createFakeCollection();
    model = createModel(FlagModel, collection);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe("create", () => {
    it("checks duplicate names and inserts a flag", async () => {
      collection.find.mockReturnValue(createCursor([]));
      collection.insertOne.mockImplementation(async (document: any) => ({
        insertedId: document._id,
        acknowledged: true,
      }));
      const flag = makeFlag();

      const uuid = await model.create(flag);

      expect(uuid).toHaveLength(24);
      expect(flag.uuid).toBe(uuid);
      expect(collection.find).toHaveBeenCalledWith({
        name: flag.name,
        bucket_uuid: flag.bucket_uuid,
      });
      expect(collection.insertOne).toHaveBeenCalledWith(flag, {
        writeConcern: { w: 1, j: true },
      });
    });

    it("rejects duplicated names in the same bucket", async () => {
      collection.find.mockReturnValue(
        createCursor([makeFlag({ uuid: "d".repeat(24) })]),
      );

      await expect(model.create(makeFlag())).rejects.toBeInstanceOf(
        ExceptionRecordAlreadyExists,
      );
      expect(collection.insertOne).not.toHaveBeenCalled();
    });

    it("returns 'false' when the insert is not acknowledged", async () => {
      collection.find.mockReturnValue(createCursor([]));
      collection.insertOne.mockResolvedValue({
        insertedId: "other",
        acknowledged: false,
      });

      await expect(model.create(makeFlag())).resolves.toBe("false");
    });

    it("maps duplicate key errors", async () => {
      collection.find.mockReturnValue(createCursor([]));
      collection.insertOne.mockRejectedValue({ code: 11000 });

      await expect(model.create(makeFlag())).rejects.toBeInstanceOf(
        ExceptionRecordAlreadyExists,
      );
    });

    it("maps unexpected errors", async () => {
      jest.spyOn(console, "log").mockImplementation(() => {});
      collection.find.mockReturnValue(createCursor([]));
      collection.insertOne.mockRejectedValue(new Error("boom"));

      await expect(model.create(makeFlag())).rejects.toThrow(
        "DB Unexpected Error",
      );
    });
  });

  describe("updateOne", () => {
    it("checks duplicate names then replaces the document", async () => {
      const flag = makeFlag({ uuid: "d".repeat(24) });
      collection.find.mockReturnValue(createCursor([]));
      collection.replaceOne.mockResolvedValue({
        acknowledged: true,
        matchedCount: 1,
      });

      await expect(model.updateOne(flag)).resolves.toBe(true);
      expect(collection.replaceOne).toHaveBeenCalledWith(
        { uuid: flag.uuid },
        flag,
        { upsert: false, writeConcern: { w: 1, j: true } },
      );
    });

    it("returns false when no document matched", async () => {
      collection.find.mockReturnValue(createCursor([]));
      collection.replaceOne.mockResolvedValue({
        acknowledged: true,
        matchedCount: 0,
      });

      await expect(
        model.updateOne(makeFlag({ uuid: "d".repeat(24) })),
      ).resolves.toBe(false);
    });

    it("rejects when another flag already uses the name", async () => {
      collection.find.mockReturnValue(
        createCursor([makeFlag({ uuid: "e".repeat(24) })]),
      );

      await expect(
        model.updateOne(makeFlag({ uuid: "d".repeat(24) })),
      ).rejects.toBeInstanceOf(ExceptionRecordAlreadyExists);
    });

    it("maps duplicate key errors", async () => {
      collection.find.mockReturnValue(createCursor([]));
      collection.replaceOne.mockRejectedValue({ code: 11000 });

      await expect(
        model.updateOne(makeFlag({ uuid: "d".repeat(24) })),
      ).rejects.toBeInstanceOf(ExceptionRecordAlreadyExists);
    });

    it("maps unexpected errors", async () => {
      jest.spyOn(console, "log").mockImplementation(() => {});
      collection.find.mockReturnValue(createCursor([]));
      collection.replaceOne.mockRejectedValue(new Error("boom"));

      await expect(
        model.updateOne(makeFlag({ uuid: "d".repeat(24) })),
      ).rejects.toThrow("DB Unexpected Error");
    });
  });

  describe("delete operations", () => {
    it("deleteByUuId returns true when a document is deleted", async () => {
      collection.deleteOne.mockResolvedValue({
        deletedCount: 1,
        acknowledged: true,
      });

      await expect(model.deleteByUuId("flag-uuid")).resolves.toBe(true);
    });

    it("deleteByUuId returns false when nothing is deleted", async () => {
      collection.deleteOne.mockResolvedValue({
        deletedCount: 0,
        acknowledged: true,
      });

      await expect(model.deleteByUuId("flag-uuid")).resolves.toBe(false);
    });

    it("deleteByBucketUuId deletes every flag in the bucket", async () => {
      collection.deleteMany.mockResolvedValue({ acknowledged: true });

      await expect(model.deleteByBucketUuId("bucket-uuid")).resolves.toBe(true);
      expect(collection.deleteMany).toHaveBeenCalledWith(
        { bucket_uuid: "bucket-uuid" },
        { writeConcern: { w: 1, j: true } },
      );
    });

    it("deleteByBucketUuId returns false when not acknowledged", async () => {
      collection.deleteMany.mockResolvedValue({ acknowledged: false });

      await expect(model.deleteByBucketUuId("bucket-uuid")).resolves.toBe(
        false,
      );
    });

    it("deleteFromTags pulls the tag from every flag", async () => {
      collection.updateMany.mockResolvedValue({ acknowledged: true });

      await expect(model.deleteFromTags("tag-1")).resolves.toBe(true);
      expect(collection.updateMany).toHaveBeenCalledWith(
        { tags: "tag-1" },
        { $pull: { tags: "tag-1" } },
        { writeConcern: { w: 1, j: true } },
      );
    });

    it("deleteFromContexts pulls the context from every flag", async () => {
      collection.updateMany.mockResolvedValue({ acknowledged: true });

      await expect(model.deleteFromContexts("context-1")).resolves.toBe(true);
      expect(collection.updateMany).toHaveBeenCalledWith(
        { "contexts.bucket_context_uuid": "context-1" },
        { $pull: { contexts: { bucket_context_uuid: "context-1" } } },
        { writeConcern: { w: 1, j: true } },
      );
    });
  });

  describe("read operations", () => {
    it("getByNameAndBucketUuid returns a matching flag", async () => {
      const flag = makeFlag({ uuid: "d".repeat(24) });
      collection.find.mockReturnValue(createCursor([flag]));

      await expect(
        model.getByNameAndBucketUuid(flag.name, flag.bucket_uuid),
      ).resolves.toBe(flag);
    });

    it("getByNameAndBucketUuid returns an empty flag when not found", async () => {
      collection.find.mockReturnValue(createCursor([]));

      const result = await model.getByNameAndBucketUuid("name", "bucket");

      expect(result).toBeInstanceOf(FlagDataObject);
      expect(result.uuid).toBe("");
    });

    it("getByNameAndContextKey returns a matching flag", async () => {
      const flag = makeFlag({ uuid: "d".repeat(24) });
      collection.find.mockReturnValue(createCursor([flag]));

      await expect(
        model.getByNameAndContextKey(flag.name, "context"),
      ).resolves.toBe(flag);
      expect(collection.find).toHaveBeenCalledWith({
        name: flag.name,
        "contexts.bucket_context_uuid": "context",
      });
    });

    it("getByUuId returns a matching flag", async () => {
      const flag = makeFlag({ uuid: "d".repeat(24) });
      collection.find.mockReturnValue(createCursor([flag]));

      await expect(model.getByUuId(flag.uuid)).resolves.toBe(flag);
    });

    it("getByUuId returns an empty flag when not found", async () => {
      collection.find.mockReturnValue(createCursor([]));

      const result = await model.getByUuId("missing");

      expect(result).toBeInstanceOf(FlagDataObject);
      expect(result.uuid).toBe("");
    });

    it("getAll does not turn bucket_uuid into a regex", async () => {
      collection.aggregate.mockReturnValue(createCursor([]));
      const filter = { bucket_uuid: "bucket-uuid", name: "flag" };

      await model.getAll(filter, 0, 0);

      expect(filter.bucket_uuid).toBe("bucket-uuid");
      expect(filter.name).toBeInstanceOf(RegExp);
    });

    it("getAll adds skip and limit stages when requested", async () => {
      collection.aggregate.mockReturnValue(createCursor([]));

      await model.getAll({}, 10, 20);

      const pipeline = collection.aggregate.mock.calls[0][0];
      expect(pipeline).toContainEqual({ $skip: 20 });
      expect(pipeline).toContainEqual({ $limit: 10 });
    });

    it("getCount keeps bucket_uuid as a string", async () => {
      collection.countDocuments.mockResolvedValue(2);
      const filter = { bucket_uuid: "bucket-uuid", name: "flag" };

      const result = await model.getCount(filter);

      expect(result).toBe(2);
      const usedFilter = collection.countDocuments.mock.calls[0][0];
      expect(usedFilter.bucket_uuid).toBe("bucket-uuid");
      expect(usedFilter.name).toBeInstanceOf(RegExp);
      expect(filter.name).toBe("flag");
    });

    it("getAllByBucketUuid queries by bucket", async () => {
      const flags = [makeFlag()];
      collection.find.mockReturnValue(createCursor(flags));

      await expect(model.getAllByBucketUuid("bucket")).resolves.toEqual(flags);
      expect(collection.find).toHaveBeenCalledWith({ bucket_uuid: "bucket" });
    });

    it("getAllByContextUuid queries by context", async () => {
      const flags = [makeFlag()];
      collection.find.mockReturnValue(createCursor(flags));

      await expect(model.getAllByContextUuid("context")).resolves.toEqual(
        flags,
      );
      expect(collection.find).toHaveBeenCalledWith({
        "contexts.bucket_context_uuid": "context",
      });
    });

    it("fieldValueExists scopes the search to the bucket", async () => {
      collection.find.mockReturnValue(createCursor([{ uuid: "other" }]));

      await expect(
        model.fieldValueExists("bucket", "processed", "name", "value"),
      ).resolves.toBe(true);
      expect(collection.find).toHaveBeenCalledWith({
        name: "value",
        bucket_uuid: "bucket",
      });
    });

    it("fieldValueExists returns false for the processed document", async () => {
      collection.find.mockReturnValue(createCursor([{ uuid: "processed" }]));

      await expect(
        model.fieldValueExists("bucket", "processed", "name", "value"),
      ).resolves.toBe(false);
    });
  });

  it("dispose closes the mongo service", async () => {
    const mongoService = { dispose: jest.fn() };
    model = createModel(FlagModel, collection, mongoService);

    await model.dispose();

    expect(mongoService.dispose).toHaveBeenCalledTimes(1);
  });
});
