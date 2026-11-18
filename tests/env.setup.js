// Deterministic environment for the unit tests. These values are only used in
// the test process; no real MongoDB connection is ever opened.
process.env.LIBERTY_FLAG_PLUGIN_MONGO_URI = "mongodb://127.0.0.1:27017";
process.env.LIBERTY_FLAG_READ_ACCESS_TOKEN = "test-read-access-token";
process.env.LIBERTY_FLAG_WRITE_ACCESS_TOKEN = "test-write-access-token";
