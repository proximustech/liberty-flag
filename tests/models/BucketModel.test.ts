import { BucketModel } from "../../models/BucketModel";
import { BucketDataObject } from "../../dataObjects/BucketDataObject";
import { ExceptionRecordAlreadyExists } from "../../../../types/exceptions";
import {
  createCursor,
  createFakeCollection,
  createModel,
} from "../helpers/fakeCollection";

const makeBucket = (overrides: Partial<BucketDataObject> = {}) => {
  const bucket = new BucketDataObject();
  bucket.name = "valid-bucket";
  return Object.assign(bucket, overrides);
};

describe("BucketModel", () => {
  let collection: any;
  let model: any;

  beforeEach(() => {
    collection = createFakeCollection();
    model = createModel(BucketModel, collection);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe("create", () => {
    it("assigns a 24 character uuid and inserts the bucket", async () => {
      collection.insertOne.mockImplementation(async (document: any) => ({
        insertedId: document._id,
        acknowledged: true,
      }));
      const bucket = makeBucket();

      const uuid = await model.create(bucket);

      expect(uuid).toHaveLength(24);
      expect(bucket.uuid).toBe(uuid);
      expect(bucket._id).toBeDefined();
      expect(collection.insertOne).toHaveBeenCalledWith(bucket, {
        writeConcern: { w: 1, j: true },
      });
    });

    it("returns 'false' when the insert is not acknowledged", async () => {
      collection.insertOne.mockResolvedValue({
        insertedId: "different",
        acknowledged: false,
      });

      await expect(model.create(makeBucket())).resolves.toBe("false");
    });

    it("maps duplicate key errors to ExceptionRecordAlreadyExists", async () => {
      collection.insertOne.mockRejectedValue({ code: 11000 });

      await expect(model.create(makeBucket())).rejects.toBeInstanceOf(
        ExceptionRecordAlreadyExists,
      );
    });

    it("maps unexpected database errors to a generic error", async () => {
      const log = jest.spyOn(console, "log").mockImplementation(() => {});
      collection.insertOne.mockRejectedValue(new Error("boom"));

      await expect(model.create(makeBucket())).rejects.toThrow(
        "DB Unexpected Error",
      );
      expect(log).toHaveBeenCalled();
    });
  });

  describe("updateOne", () => {
    it("returns true when a document was replaced", async () => {
      collection.replaceOne.mockResolvedValue({
        acknowledged: true,
        matchedCount: 1,
      });
      const bucket = makeBucket({ uuid: "a".repeat(24) });

      await expect(model.updateOne(bucket)).resolves.toBe(true);

      expect(collection.replaceOne).toHaveBeenCalledWith(
        { uuid: bucket.uuid },
        bucket,
        { upsert: false, writeConcern: { w: 1, j: true } },
      );
    });

    it("returns false when no document matched", async () => {
      collection.replaceOne.mockResolvedValue({
        acknowledged: true,
        matchedCount: 0,
      });

      await expect(
        model.updateOne(makeBucket({ uuid: "a".repeat(24) })),
      ).resolves.toBe(false);
    });

    it("maps duplicate key errors", async () => {
      collection.replaceOne.mockRejectedValue({ code: 11000 });

      await expect(
        model.updateOne(makeBucket({ uuid: "a".repeat(24) })),
      ).rejects.toBeInstanceOf(ExceptionRecordAlreadyExists);
    });

    it("maps unexpected errors", async () => {
      jest.spyOn(console, "log").mockImplementation(() => {});
      collection.replaceOne.mockRejectedValue(new Error("boom"));

      await expect(
        model.updateOne(makeBucket({ uuid: "a".repeat(24) })),
      ).rejects.toThrow("DB Unexpected Error");
    });
  });

  describe("delete operations", () => {
    it("deleteByUuId returns true when one document is deleted", async () => {
      collection.deleteOne.mockResolvedValue({
        deletedCount: 1,
        acknowledged: true,
      });

      await expect(model.deleteByUuId("bucket-uuid")).resolves.toBe(true);
      expect(collection.deleteOne).toHaveBeenCalledWith(
        { uuid: "bucket-uuid" },
        { writeConcern: { w: 1, j: true } },
      );
    });

    it("deleteByUuId returns false when nothing is deleted", async () => {
      collection.deleteOne.mockResolvedValue({
        deletedCount: 0,
        acknowledged: true,
      });

      await expect(model.deleteByUuId("bucket-uuid")).resolves.toBe(false);
    });

    it("deleteFromTags uses updateMany with $pull", async () => {
      collection.updateMany.mockResolvedValue({ acknowledged: true });

      await expect(model.deleteFromTags("tag-1")).resolves.toBe(true);
      expect(collection.updateMany).toHaveBeenCalledWith(
        { tags: "tag-1" },
        { $pull: { tags: "tag-1" } },
        { writeConcern: { w: 1, j: true } },
      );
    });

    it("deleteFromTags returns false when not acknowledged", async () => {
      collection.updateMany.mockResolvedValue({ acknowledged: false });

      await expect(model.deleteFromTags("tag-1")).resolves.toBe(false);
    });
  });

  describe("read operations", () => {
    it("getByUuId returns the matching document", async () => {
      const document = makeBucket({ uuid: "a".repeat(24) });
      collection.find.mockReturnValue(createCursor([document]));

      await expect(model.getByUuId(document.uuid)).resolves.toBe(document);
      expect(collection.find).toHaveBeenCalledWith({ uuid: document.uuid });
    });

    it("getByUuId returns an empty data object when nothing matches", async () => {
      collection.find.mockReturnValue(createCursor([]));

      const result = await model.getByUuId("missing");

      expect(result).toBeInstanceOf(BucketDataObject);
      expect(result.uuid).toBe("");
    });

    it("getAll converts string filters to regex and builds the pipeline", async () => {
      const document = makeBucket();
      collection.aggregate.mockReturnValue(createCursor([document]));
      const filter = { name: "bucket" };

      const result = await model.getAll(filter, 5, 2);

      expect(result).toEqual([document]);
      expect(filter.name).toBeInstanceOf(RegExp);
      const pipeline = collection.aggregate.mock.calls[0][0];
      expect(pipeline[0]).toEqual({ $match: filter });
      expect(pipeline[1]).toEqual({ $sort: { name: 1 } });
      expect(pipeline).toContainEqual({ $skip: 2 });
      expect(pipeline).toContainEqual({ $limit: 5 });
    });

    it("getAll omits skip and limit when they are zero", async () => {
      collection.aggregate.mockReturnValue(createCursor([]));

      await model.getAll({}, 0, 0);

      const pipeline = collection.aggregate.mock.calls[0][0];
      expect(pipeline).toHaveLength(2);
    });

    it("getCount converts a cloned filter and returns the count", async () => {
      collection.countDocuments.mockResolvedValue(3);
      const filter = { name: "bucket" };

      const count = await model.getCount(filter);

      expect(count).toBe(3);
      expect(filter.name).toBe("bucket");
      const usedFilter = collection.countDocuments.mock.calls[0][0];
      expect(usedFilter.name).toBeInstanceOf(RegExp);
    });

    it("fieldValueExists returns true for a different document", async () => {
      collection.find.mockReturnValue(createCursor([{ uuid: "a".repeat(24) }]));

      await expect(
        model.fieldValueExists("b".repeat(24), "name", "value"),
      ).resolves.toBe(true);
      expect(collection.find).toHaveBeenCalledWith({ name: "value" });
    });

    it("fieldValueExists returns false for the same document", async () => {
      collection.find.mockReturnValue(createCursor([{ uuid: "a".repeat(24) }]));

      await expect(
        model.fieldValueExists("a".repeat(24), "name", "value"),
      ).resolves.toBe(false);
    });

    it("fieldValueExists returns false when nothing matches", async () => {
      collection.find.mockReturnValue(createCursor([]));

      await expect(
        model.fieldValueExists("a".repeat(24), "name", "value"),
      ).resolves.toBe(false);
    });
  });

  it("dispose closes the mongo service", async () => {
    const mongoService = { dispose: jest.fn() };
    model = createModel(BucketModel, collection, mongoService);

    await model.dispose();

    expect(mongoService.dispose).toHaveBeenCalledTimes(1);
  });
});
