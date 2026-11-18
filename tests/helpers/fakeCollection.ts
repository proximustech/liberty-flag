/**
 * Small in-memory doubles used by the model tests. They mimic only the parts
 * of the MongoDB driver API that the plugin models use.
 */

export const createCursor = (documents: any[] = []) => {
  let index = 0;
  return {
    hasNext: jest.fn(async () => index < documents.length),
    next: jest.fn(async () => documents[index++]),
    toArray: jest.fn(async () => [...documents]),
  };
};

export const createFakeCollection = (overrides: any = {}) => {
  const collection: any = {
    find: jest.fn(() => createCursor()),
    aggregate: jest.fn(() => createCursor()),
    insertOne: jest.fn(),
    replaceOne: jest.fn(),
    deleteOne: jest.fn(),
    deleteMany: jest.fn(),
    updateMany: jest.fn(),
    countDocuments: jest.fn(),
  };

  return Object.assign(collection, overrides);
};

export const createModel = (
  ModelClass: any,
  collection: any,
  mongoService: any = { dispose: jest.fn() },
) => {
  const model = Object.create(ModelClass.prototype);
  model.collection = collection;
  model.mongoService = mongoService;
  return model;
};
