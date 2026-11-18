import { TagModel } from "../../models/TagModel";
import { TagDataObject } from "../../dataObjects/TagDataObject";
import { ExceptionRecordAlreadyExists } from "../../../../types/exceptions";
import {
  createCursor,
  createFakeCollection,
  createModel,
} from "../helpers/fakeCollection";

const makeTag = (overrides: Partial<TagDataObject> = {}) => {
  const tag = new TagDataObject();
  tag.name = "valid-tag";
  return Object.assign(tag, overrides);
};

describe("TagModel", () => {
  let collection: any;
  let model: any;

  beforeEach(() => {
    collection = createFakeCollection();
    model = createModel(TagModel, collection);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe("create", () => {
    it("assigns a uuid and inserts the tag", async () => {
      collection.insertOne.mockImplementation(async (document: any) => ({
        insertedId: document._id,
        acknowledged: true,
      }));
      const tag = makeTag();

      const uuid = await model.create(tag);

      expect(uuid).toHaveLength(24);
      expect(tag.uuid).toBe(uuid);
      expect(collection.insertOne).toHaveBeenCalledWith(tag, {
        writeConcern: { w: 1, j: true },
      });
    });

    it("returns 'false' when the insert is not acknowledged", async () => {
      collection.insertOne.mockResolvedValue({
        insertedId: "different",
        acknowledged: false,
      });

      await expect(model.create(makeTag())).resolves.toBe("false");
    });

    it("maps duplicate key errors", async () => {
      collection.insertOne.mockRejectedValue({ code: 11000 });

      await expect(model.create(makeTag())).rejects.toBeInstanceOf(
        ExceptionRecordAlreadyExists,
      );
    });

    it("maps unexpected errors", async () => {
      jest.spyOn(console, "log").mockImplementation(() => {});
      collection.insertOne.mockRejectedValue(new Error("boom"));

      await expect(model.create(makeTag())).rejects.toThrow(
        "DB Unexpected Error",
      );
    });
  });

  describe("updateOne", () => {
    it("returns true when a document was replaced", async () => {
      collection.replaceOne.mockResolvedValue({
        acknowledged: true,
        matchedCount: 1,
      });
      const tag = makeTag({ uuid: "a".repeat(24) });

      await expect(model.updateOne(tag)).resolves.toBe(true);
      expect(collection.replaceOne).toHaveBeenCalledWith(
        { uuid: tag.uuid },
        tag,
        { upsert: false, writeConcern: { w: 1, j: true } },
      );
    });

    it("returns false when no document matched", async () => {
      collection.replaceOne.mockResolvedValue({
        acknowledged: true,
        matchedCount: 0,
      });

      await expect(
        model.updateOne(makeTag({ uuid: "a".repeat(24) })),
      ).resolves.toBe(false);
    });

    it("maps duplicate key errors", async () => {
      collection.replaceOne.mockRejectedValue({ code: 11000 });

      await expect(
        model.updateOne(makeTag({ uuid: "a".repeat(24) })),
      ).rejects.toBeInstanceOf(ExceptionRecordAlreadyExists);
    });

    it("maps unexpected errors", async () => {
      jest.spyOn(console, "log").mockImplementation(() => {});
      collection.replaceOne.mockRejectedValue(new Error("boom"));

      await expect(
        model.updateOne(makeTag({ uuid: "a".repeat(24) })),
      ).rejects.toThrow("DB Unexpected Error");
    });
  });

  describe("delete operations", () => {
    it("deleteByUuId returns true when one document is deleted", async () => {
      collection.deleteOne.mockResolvedValue({
        deletedCount: 1,
        acknowledged: true,
      });

      await expect(model.deleteByUuId("tag-uuid")).resolves.toBe(true);
      expect(collection.deleteOne).toHaveBeenCalledWith(
        { uuid: "tag-uuid" },
        { writeConcern: { w: 1, j: true } },
      );
    });

    it("deleteByUuId returns false when nothing is deleted", async () => {
      collection.deleteOne.mockResolvedValue({
        deletedCount: 0,
        acknowledged: true,
      });

      await expect(model.deleteByUuId("tag-uuid")).resolves.toBe(false);
    });
  });

  describe("read operations", () => {
    it("getByUuId returns the matching tag", async () => {
      const tag = makeTag({ uuid: "a".repeat(24) });
      collection.find.mockReturnValue(createCursor([tag]));

      await expect(model.getByUuId(tag.uuid)).resolves.toBe(tag);
    });

    it("getByUuId returns an empty tag when nothing matches", async () => {
      collection.find.mockReturnValue(createCursor([]));

      const result = await model.getByUuId("missing");

      expect(result).toBeInstanceOf(TagDataObject);
      expect(result.uuid).toBe("");
    });

    it("getAll converts string filters and adds pagination stages", async () => {
      collection.aggregate.mockReturnValue(createCursor([]));
      const filter = { name: "tag" };

      await model.getAll(filter, 5, 10);

      expect(filter.name).toBeInstanceOf(RegExp);
      const pipeline = collection.aggregate.mock.calls[0][0];
      expect(pipeline[0]).toEqual({ $match: filter });
      expect(pipeline).toContainEqual({ $skip: 10 });
      expect(pipeline).toContainEqual({ $limit: 5 });
    });

    it("getCount converts a cloned filter and returns the count", async () => {
      collection.countDocuments.mockResolvedValue(7);
      const filter = { name: "tag" };

      const result = await model.getCount(filter);

      expect(result).toBe(7);
      expect(filter.name).toBe("tag");
      expect(collection.countDocuments.mock.calls[0][0].name).toBeInstanceOf(
        RegExp,
      );
    });

    it("fieldValueExists returns true for a different document", async () => {
      collection.find.mockReturnValue(createCursor([{ uuid: "other" }]));

      await expect(
        model.fieldValueExists("processed", "name", "value"),
      ).resolves.toBe(true);
      expect(collection.find).toHaveBeenCalledWith({ name: "value" });
    });

    it("fieldValueExists returns false for the same document", async () => {
      collection.find.mockReturnValue(createCursor([{ uuid: "processed" }]));

      await expect(
        model.fieldValueExists("processed", "name", "value"),
      ).resolves.toBe(false);
    });

    it("fieldValueExists returns false when nothing matches", async () => {
      collection.find.mockReturnValue(createCursor([]));

      await expect(
        model.fieldValueExists("processed", "name", "value"),
      ).resolves.toBe(false);
    });
  });

  it("dispose closes the mongo service", async () => {
    const mongoService = { dispose: jest.fn() };
    model = createModel(TagModel, collection, mongoService);

    await model.dispose();

    expect(mongoService.dispose).toHaveBeenCalledTimes(1);
  });
});
