/**
 * @file Tests of the source readers: file-based routes, endpoint declarations, and schema / model readers.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { endpointsFromSource } from '../scripts/lib/routes/endpoints.js';
import { cleanRoute, routesFromPaths } from '../scripts/lib/routes/file-routes.js';
import { prismaModels, splitTopLevel, sqlTables } from '../scripts/lib/schema/declarative.js';
import { firestoreCollections, jvmEntities, mongooseModels, pythonModels, stringConstants } from '../scripts/lib/schema/orm.js';

test('file-based routes of Next.js, SvelteKit, Nuxt and Remix', () => {
  const { pages, api } = routesFromPaths([
    'app/page.tsx', 'app/(shop)/cart/page.tsx', 'app/blog/[slug]/page.mdx', 'app/api/users/route.ts', 'app/layout.tsx',
    'pages/_app.tsx', 'pages/about.tsx', 'pages/api/login.ts', 'src/routes/+page.svelte', 'src/routes/todos/+server.ts', 'app/routes/notes.$id.tsx',
  ]);
  assert.deepEqual(pages.map((p) => p.route), ['/', '/', '/about', '/blog/[slug]', '/cart', '/notes/$id']);
  assert.deepEqual(api.map((p) => `${p.framework} ${p.route}`), ['Next.js /api/login', 'Next.js /api/users', 'SvelteKit /todos']);
  assert.equal(cleanRoute('/(group)/a/index'), '/a');
});

test('endpoints of Express, Flask, FastAPI, Django, Spring, Ktor and Laravel', () => {
  const found = (file, text) => endpointsFromSource(file, text).map((e) => `${e.method} ${e.path}`);
  assert.deepEqual(found('server.js', "app.get('/users', h)\nrouter.post(\"/users/:id\", h)\nfoo.get('/no')"), ['GET /users', 'POST /users/:id']);
  assert.deepEqual(found('app.py', "@app.route('/login', methods=['POST'])\n@app.route('/')\n@router.delete(\"/items/{id}\")"), ['POST /login', 'GET /', 'DELETE /items/{id}']);
  assert.deepEqual(found('shop/urls.py', "path('cart/', views.cart)"), ['ANY /cart/']);
  assert.deepEqual(found('Api.java', '@GetMapping("/a")\n@RequestMapping(value = "/b")'), ['GET /a', 'ANY /b']);
  assert.deepEqual(found('Routes.kt', 'routing {\n    get("/health") {\n'), ['GET /health']);
  assert.deepEqual(found('web.php', "Route::post('/save', [C::class, 'x']);"), ['POST /save']);
  assert.equal(endpointsFromSource('server.js', "\n\napp.put('/x', h)")[0].line, 3);
});

test('SQL tables skip constraints and comments', () => {
  const sql = `-- users
    CREATE TABLE IF NOT EXISTS "users" (id SERIAL PRIMARY KEY, name VARCHAR(80) NOT NULL, price NUMERIC(10, 2), CONSTRAINT u UNIQUE (name));
    /* create table ghost (x int); */ create table orders(id int, user_id int, FOREIGN KEY (user_id) REFERENCES users(id));`;
  assert.deepEqual(sqlTables(sql), [
    { name: 'users', source: 'SQL', fields: [{ name: 'id', type: 'SERIAL' }, { name: 'name', type: 'VARCHAR(80)' }, { name: 'price', type: 'NUMERIC(10, 2)' }] },
    { name: 'orders', source: 'SQL', fields: [{ name: 'id', type: 'int' }, { name: 'user_id', type: 'int' }] },
  ]);
  assert.deepEqual(splitTopLevel('a int, b numeric(1, 2)'), ['a int', 'b numeric(1, 2)']);
});

test('Prisma models', () => {
  const models = prismaModels('model User {\n  id Int @id // key\n  posts Post[]\n  @@map("users")\n}\nenum Role { A }\nmodel Post {\n  id Int\n}\n');
  assert.deepEqual(models, [
    { name: 'User', source: 'Prisma', fields: [{ name: 'id', type: 'Int' }, { name: 'posts', type: 'Post[]' }] },
    { name: 'Post', source: 'Prisma', fields: [{ name: 'id', type: 'Int' }] },
  ]);
});

test('Django and SQLAlchemy models', () => {
  const py = 'class Book(models.Model):\n    title = models.CharField(max_length=9)\n    year = models.IntegerField()\n\nclass Form(forms.Form):\n    x = 1\n'
    + 'class User(Base):\n    __tablename__ = "users"\n    id = Column(Integer, primary_key=True)\n    name: Mapped[str] = mapped_column(String)\n';
  assert.deepEqual(pythonModels(py), [
    { name: 'Book', source: 'Django', fields: [{ name: 'title', type: 'CharField' }, { name: 'year', type: 'IntegerField' }] },
    { name: 'User', source: 'SQLAlchemy', fields: [{ name: 'id', type: 'Integer' }, { name: 'name', type: 'String' }] },
  ]);
});

test('Room and JPA entities', () => {
  const room = jvmEntities('@Entity(tableName = "notes")\ndata class Note(\n  @PrimaryKey val id: Int,\n  val text: String?\n)');
  assert.deepEqual(room, [{ name: 'Note', source: 'Room', fields: [{ name: 'id', type: 'Int' }, { name: 'text', type: 'String?' }] }]);
  const jpa = jvmEntities('@Entity\n@Table(name="t")\npublic class Item {\n  @Id\n  private Long id;\n  private String name;\n}');
  assert.deepEqual(jpa, [{ name: 'Item', source: 'JPA', fields: [{ name: 'id', type: 'Long' }, { name: 'name', type: 'String' }] }]);
});

test('Mongoose models and Firestore collections, also through constants', () => {
  assert.deepEqual(mongooseModels("export default mongoose.model('User', schema)").map((m) => m.name), ['User']);
  const constants = stringConstants('const val USERS = "users"\nstatic final String ORDERS = "orders";\nval lower = "x"');
  assert.deepEqual(constants, { USERS: 'users', ORDERS: 'orders' });
  const code = 'db.collection("events").get()\ncollection(db, \'tasks\')\nfirestore.collection(USERS)\ncollection(UNKNOWN)';
  assert.deepEqual(firestoreCollections(code, constants), ['events', 'tasks', 'users']);
});
