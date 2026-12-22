const fs = require('node:fs');
const path = require('node:path');
const mongoose = require('mongoose');
const {
  restaurantRecordSchema,
  dishRecordSchema,
} = require('../src/validators/catalog.validator');
const Restaurant = require('../src/models/Restaurant');
const Dish = require('../src/models/Dish');

const datasetDirectory = path.resolve(__dirname, '../../data/twiggy_genie_v1');
const numericFields = new Set([
  'lat',
  'lng',
  'rating',
  'price_band',
  'spice_level',
  'price',
  'prep_minutes',
]);
const booleanFields = new Set(['is_open', 'jain_friendly']);

function parseCsv(contents, fileName) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  let line = 1;
  let recordLine = 1;

  for (let index = 0; index < contents.length; index += 1) {
    const character = contents[index];

    if (quoted) {
      if (character === '"') {
        if (contents[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        field += character;
        if (character === '\n') line += 1;
      }
      continue;
    }

    if (character === '"' && field.length === 0) {
      quoted = true;
    } else if (character === ',') {
      row.push(field);
      field = '';
    } else if (character === '\n' || character === '\r') {
      row.push(field);
      if (row.some((value) => value.length > 0)) {
        rows.push({ line: recordLine, values: row });
      }
      row = [];
      field = '';
      if (character === '\r' && contents[index + 1] === '\n') index += 1;
      line += 1;
      recordLine = line;
    } else {
      field += character;
    }
  }

  if (quoted) {
    throw new Error(`${fileName}: unterminated quoted field starting on line ${recordLine}`);
  }

  row.push(field);
  if (row.some((value) => value.length > 0)) rows.push({ line: recordLine, values: row });

  if (rows.length === 0) {
    throw new Error(`${fileName}: CSV file is empty`);
  }

  const headers = rows.shift().values.map((header, index) =>
    index === 0 ? header.replace(/^\uFEFF/, '') : header,
  );
  if (new Set(headers).size !== headers.length || headers.some((header) => !header)) {
    throw new Error(`${fileName}: CSV headers must be non-empty and unique`);
  }

  return {
    headers,
    rows: rows.map(({ line: rowLine, values }) => ({
      line: rowLine,
      record:
        values.length === headers.length
          ? Object.fromEntries(
              headers.map((header, index) => [header, decodeCsvValue(header, values[index])]),
            )
          : null,
      fieldCount: values.length,
    })),
  };
}

function decodeCsvValue(field, value) {
  if (field === 'allergens') {
    return value
      ? value.split(';').map((allergen) => allergen.trim()).filter(Boolean)
      : [];
  }
  if (numericFields.has(field)) {
    return value.trim() === '' ? undefined : Number(value);
  }
  if (booleanFields.has(field)) {
    if (value.toLowerCase() === 'true') return true;
    if (value.toLowerCase() === 'false') return false;
  }
  return value;
}

function readDataset(format) {
  const extension = format === 'csv' ? 'csv' : 'json';

  function readRecords(fileBase) {
    const filePath = path.join(datasetDirectory, `${fileBase}.${extension}`);
    const contents = fs.readFileSync(filePath, 'utf8');

    if (format === 'csv') {
      const { rows } = parseCsv(contents, path.basename(filePath));
      return rows.map(({ line, record, fieldCount }) => ({
        line,
        record,
        fieldCount,
      }));
    }

    const records = JSON.parse(contents);
    if (!Array.isArray(records)) {
      throw new Error(`${path.basename(filePath)}: expected a JSON array`);
    }
    return records.map((record, index) => ({ line: index + 1, record }));
  }

  return {
    restaurants: readRecords('restaurants'),
    dishes: readRecords('dishes'),
  };
}

function validateRecords(records, schema, kind, errors) {
  const valid = [];
  const seenIds = new Set();

  for (const { line, record, fieldCount } of records) {
    if (!record) {
      errors.push({ kind, line, id: null, message: `expected ${fieldCount} fields` });
      continue;
    }

    const result = schema.safeParse(record);
    if (!result.success) {
      errors.push({
        kind,
        line,
        id: typeof record.id === 'string' ? record.id : null,
        message: result.error.issues
          .map(({ path: issuePath, message }) => `${issuePath.join('.') || 'record'}: ${message}`)
          .join('; '),
      });
      continue;
    }

    if (seenIds.has(result.data.id)) {
      errors.push({
        kind,
        line,
        id: result.data.id,
        message: 'duplicate source identifier',
      });
      continue;
    }

    seenIds.add(result.data.id);
    valid.push(result.data);
  }

  return valid;
}

function validateDataset(records) {
  const errors = [];
  const restaurants = validateRecords(
    records.restaurants,
    restaurantRecordSchema,
    'restaurant',
    errors,
  );
  const dishes = validateRecords(records.dishes, dishRecordSchema, 'dish', errors);
  const restaurantIds = new Set(restaurants.map(({ id }) => id));
  const relatedDishes = dishes.filter((dish) => {
    if (restaurantIds.has(dish.restaurant_id)) return true;
    errors.push({
      kind: 'dish',
      line: null,
      id: dish.id,
      message: `references unknown restaurant ${dish.restaurant_id}`,
    });
    return false;
  });

  return { restaurants, dishes: relatedDishes, errors };
}

function toRestaurantDocument(restaurant) {
  return {
    externalId: restaurant.id,
    name: restaurant.name,
    city: restaurant.city,
    cuisine: restaurant.cuisine,
    description: restaurant.description,
    lat: restaurant.lat,
    lng: restaurant.lng,
    rating: restaurant.rating,
    openHours: restaurant.open_hours,
    isOpen: restaurant.is_open,
    priceBand: restaurant.price_band,
  };
}

async function upsertRecords(Model, records, toDocument) {
  if (records.length === 0) return { upsertedCount: 0, modifiedCount: 0 };

  const documents = records.map(toDocument);
  const existingDocuments = await Model.find({
    externalId: { $in: documents.map(({ externalId }) => externalId) },
  })
    .select(Object.keys(documents[0]).join(' '))
    .lean();
  const existingById = new Map(
    existingDocuments.map((document) => [document.externalId, document]),
  );
  const changedDocuments = documents.filter((document) => {
    const existing = existingById.get(document.externalId);
    if (!existing) return true;

    return Object.entries(document).some(([field, value]) => {
      const currentValue = existing[field];
      if (Array.isArray(value) && Array.isArray(currentValue)) {
        return (
          value.length !== currentValue.length ||
          value.some((entry, index) => entry !== currentValue[index])
        );
      }

      const currentId =
        currentValue && typeof currentValue.toHexString === 'function'
          ? currentValue.toHexString()
          : currentValue;
      const incomingId =
        value && typeof value.toHexString === 'function' ? value.toHexString() : value;
      return currentId !== incomingId;
    });
  });

  if (changedDocuments.length === 0) {
    return { upsertedCount: 0, modifiedCount: 0 };
  }

  return Model.bulkWrite(
    changedDocuments.map((document) => ({
      updateOne: {
        filter: { externalId: document.externalId },
        update: { $set: document },
        upsert: true,
      },
    })),
    { ordered: false },
  );
}

async function seedCatalog(format) {
  const validated = validateDataset(readDataset(format));
  for (const error of validated.errors) {
    const location = error.line === null ? '' : ` line ${error.line}`;
    console.error(
      `[invalid ${error.kind}${location}${error.id ? ` ${error.id}` : ''}] ${error.message}`,
    );
  }

  if (validated.restaurants.length === 0) {
    throw new Error('No valid restaurants found; refusing to import the catalog');
  }

  await Restaurant.init();
  await Dish.init();

  const restaurantResult = await upsertRecords(
    Restaurant,
    validated.restaurants,
    toRestaurantDocument,
  );
  const restaurantIds = validated.restaurants.map(({ id }) => id);
  const restaurantDocuments = await Restaurant.find({ externalId: { $in: restaurantIds } })
    .select('_id externalId')
    .lean();
  const restaurantByExternalId = new Map(
    restaurantDocuments.map((restaurant) => [restaurant.externalId, restaurant._id]),
  );

  const dishRecords = validated.dishes.filter((dish) =>
    restaurantByExternalId.has(dish.restaurant_id),
  );
  for (const dish of validated.dishes) {
    if (!restaurantByExternalId.has(dish.restaurant_id)) {
      validated.errors.push({
        kind: 'dish',
        line: null,
        id: dish.id,
        message: `restaurant ${dish.restaurant_id} was not available after import`,
      });
      console.error(
        `[invalid dish ${dish.id}] restaurant ${dish.restaurant_id} was not available after import`,
      );
    }
  }

  const dishResult = await upsertRecords(Dish, dishRecords, (dish) => ({
    externalId: dish.id,
    restaurant: restaurantByExternalId.get(dish.restaurant_id),
    name: dish.name,
    vegType: dish.veg_type,
    jainFriendly: dish.jain_friendly,
    spiceLevel: dish.spice_level,
    allergens: dish.allergens,
    price: dish.price,
    prepMinutes: dish.prep_minutes,
    rating: dish.rating,
  }));

  const [restaurantCount, dishCount] = await Promise.all([
    Restaurant.countDocuments({ externalId: { $in: restaurantIds } }),
    Dish.countDocuments({ externalId: { $in: dishRecords.map(({ id }) => id) } }),
  ]);
  if (restaurantCount !== validated.restaurants.length || dishCount !== dishRecords.length) {
    throw new Error(
      `Database count verification failed: ${restaurantCount}/${validated.restaurants.length} restaurants, ${dishCount}/${dishRecords.length} dishes`,
    );
  }

  console.info(
    `Catalog import complete (${format.toUpperCase()}): ${restaurantCount} restaurants, ${dishCount} dishes verified in MongoDB.`,
  );
  console.info(
    `Upserted ${restaurantResult.upsertedCount} restaurants and ${dishResult.upsertedCount} dishes; updated ${restaurantResult.modifiedCount} restaurants and ${dishResult.modifiedCount} dishes.`,
  );
  console.info(`Invalid records: ${validated.errors.length}.`);

  return { restaurantCount, dishCount, invalidCount: validated.errors.length };
}

function getFormat(args) {
  const formatArgument = args.find((argument) => argument.startsWith('--format='));
  const formatIndex = args.indexOf('--format');
  const format = formatArgument
    ? formatArgument.slice('--format='.length)
    : formatIndex >= 0
      ? args[formatIndex + 1]
      : 'json';

  if (!['json', 'csv'].includes(format)) {
    throw new Error('Format must be "json" or "csv" (use --format json|csv)');
  }
  return format;
}

async function main() {
  try {
    const format = getFormat(process.argv.slice(2));
    const { connectToDatabase } = require('../src/config/database');
    await connectToDatabase();
    const result = await seedCatalog(format);
    if (result.invalidCount > 0) process.exitCode = 1;
  } finally {
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(`Catalog import failed: ${error.message}`);
    process.exitCode = 1;
  });
}

module.exports = { getFormat, parseCsv, readDataset, seedCatalog, validateDataset };
