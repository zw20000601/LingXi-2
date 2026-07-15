const testDatabaseUrl = process.env.TEST_DATABASE_URL;

if (
  testDatabaseUrl &&
  testDatabaseUrl.includes("lingxi_test") &&
  !testDatabaseUrl.includes("USER:PASSWORD") &&
  !testDatabaseUrl.includes("postgres:password")
) {
  process.env.DATABASE_URL = testDatabaseUrl;
}
