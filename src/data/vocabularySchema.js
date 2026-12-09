export const CEFR_LEVELS = Object.freeze(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']);

const VALID_CEFR_LEVEL_SET = new Set(CEFR_LEVELS);

export const REQUIRED_VOCABULARY_FIELDS = Object.freeze([
  'id',
  'word',
  'level',
  'partOfSpeech',
  'definition',
  'banglaMeaning',
  'example',
  'topic',
]);

export const OPTIONAL_VOCABULARY_ARRAY_FIELDS = Object.freeze([
  'wordForms',
  'synonyms',
  'antonyms',
  'collocations',
]);

export const OPTIONAL_VOCABULARY_TEXT_FIELDS = Object.freeze(['usageNote']);

export const VOCABULARY_SCHEMA = Object.freeze({
  version: 1,
  allowedLevels: CEFR_LEVELS,
  requiredFields: REQUIRED_VOCABULARY_FIELDS,
  optionalArrayFields: OPTIONAL_VOCABULARY_ARRAY_FIELDS,
  optionalTextFields: OPTIONAL_VOCABULARY_TEXT_FIELDS,
  fields: Object.freeze({
    id: { type: 'string', required: true, nonEmpty: true },
    word: { type: 'string', required: true, nonEmpty: true },
    level: { type: 'string', required: true, enum: CEFR_LEVELS },
    partOfSpeech: { type: 'string', required: true, nonEmpty: true },
    definition: { type: 'string', required: true, nonEmpty: true },
    banglaMeaning: { type: 'string', required: true, nonEmpty: true },
    example: { type: 'string', required: true, nonEmpty: true },
    wordForms: {
      type: 'array',
      required: false,
      default: [],
      itemSchema: {
        form: { type: 'string', required: true, nonEmpty: true },
        partOfSpeech: { type: 'string', required: true, nonEmpty: true },
        note: { type: 'string', required: false, default: '' },
      },
    },
    synonyms: { type: 'array', itemType: 'string', required: false, default: [] },
    antonyms: { type: 'array', itemType: 'string', required: false, default: [] },
    topic: { type: 'string', required: true, nonEmpty: true },
    collocations: { type: 'array', itemType: 'string', required: false, default: [] },
    usageNote: { type: 'string', required: false, default: '' },
  }),
});

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function getRecordLabel(record, recordIndex) {
  const id = isNonEmptyString(record?.id) ? record.id.trim() : null;
  const word = isNonEmptyString(record?.word) ? record.word.trim() : null;
  const parts = [];
  if (Number.isInteger(recordIndex)) {
    parts.push(`record #${recordIndex}`);
  }
  if (id) {
    parts.push(`id="${id}"`);
  }
  if (word) {
    parts.push(`word="${word}"`);
  }
  return parts.length > 0 ? parts.join(' ') : 'vocabulary record';
}

function createValidationError({
  field,
  message,
  code,
  record = null,
  recordIndex = null,
}) {
  return {
    field,
    code,
    message,
    recordId: isNonEmptyString(record?.id) ? record.id.trim() : null,
    word: isNonEmptyString(record?.word) ? record.word.trim() : null,
    recordIndex: Number.isInteger(recordIndex) ? recordIndex : null,
  };
}

export function isValidCefrLevel(level) {
  return typeof level === 'string' && VALID_CEFR_LEVEL_SET.has(level);
}

export function isValidFirestoreDocumentId(id) {
  if (!isNonEmptyString(id)) {
    return false;
  }
  const trimmed = id.trim();
  if (trimmed === '.' || trimmed === '..' || trimmed.includes('/')) {
    return false;
  }
  return true;
}

export function validateWordFormEntry(
  entry,
  entryIndex = 0,
  { record = null, recordIndex = null } = {}
) {
  const errors = [];
  const prefix = `wordForms[${entryIndex}]`;
  const label = getRecordLabel(record, recordIndex);

  if (!isPlainObject(entry)) {
    errors.push(
      createValidationError({
        field: prefix,
        code: 'INVALID_WORD_FORM_ENTRY',
        message: `${label}: "${prefix}" must be an object with "form", "partOfSpeech", and "note".`,
        record,
        recordIndex,
      })
    );
    return errors;
  }

  if (!isNonEmptyString(entry.form)) {
    errors.push(
      createValidationError({
        field: `${prefix}.form`,
        code: 'INVALID_WORD_FORM_VALUE',
        message: `${label}: "${prefix}.form" must be a non-empty string.`,
        record,
        recordIndex,
      })
    );
  }

  if (!isNonEmptyString(entry.partOfSpeech)) {
    errors.push(
      createValidationError({
        field: `${prefix}.partOfSpeech`,
        code: 'INVALID_WORD_FORM_POS',
        message: `${label}: "${prefix}.partOfSpeech" must be a non-empty string.`,
        record,
        recordIndex,
      })
    );
  }

  if (entry.note !== undefined && typeof entry.note !== 'string') {
    errors.push(
      createValidationError({
        field: `${prefix}.note`,
        code: 'INVALID_WORD_FORM_NOTE',
        message: `${label}: "${prefix}.note" must be a string when provided.`,
        record,
        recordIndex,
      })
    );
  }

  return errors;
}

function validateOptionalStringArrayField(
  record,
  fieldName,
  recordIndex = null
) {
  const value = record[fieldName];
  if (value === undefined || value === null) {
    return [];
  }

  const label = getRecordLabel(record, recordIndex);
  if (!Array.isArray(value)) {
    return [
      createValidationError({
        field: fieldName,
        code: 'INVALID_ARRAY_FIELD',
        message: `${label}: "${fieldName}" must be an array of non-empty strings.`,
        record,
        recordIndex,
      }),
    ];
  }

  const errors = [];
  value.forEach((item, idx) => {
    if (!isNonEmptyString(item)) {
      errors.push(
        createValidationError({
          field: `${fieldName}[${idx}]`,
          code: 'INVALID_ARRAY_ITEM',
          message: `${label}: "${fieldName}[${idx}]" must be a non-empty string.`,
          record,
          recordIndex,
        })
      );
    }
  });

  return errors;
}

export function normalizeVocabularyRecord(record) {
  if (!isPlainObject(record)) {
    return null;
  }

  const normalizeText = (value) =>
    typeof value === 'string' ? value.trim() : '';

  const normalizeStringArray = (value) => {
    if (!Array.isArray(value)) {
      return [];
    }
    return value
      .filter((item) => isNonEmptyString(item))
      .map((item) => item.trim());
  };

  const normalizeWordForms = (value) => {
    if (!Array.isArray(value)) {
      return [];
    }
    return value
      .filter((entry) => isPlainObject(entry) && isNonEmptyString(entry.form))
      .map((entry) => ({
        form: entry.form.trim(),
        partOfSpeech: normalizeText(entry.partOfSpeech),
        note: normalizeText(entry.note),
      }));
  };

  return {
    id: normalizeText(record.id),
    word: normalizeText(record.word),
    level: normalizeText(record.level).toUpperCase(),
    partOfSpeech: normalizeText(record.partOfSpeech),
    definition: normalizeText(record.definition),
    banglaMeaning: normalizeText(record.banglaMeaning),
    example: normalizeText(record.example),
    wordForms: normalizeWordForms(record.wordForms),
    synonyms: normalizeStringArray(record.synonyms),
    antonyms: normalizeStringArray(record.antonyms),
    topic: normalizeText(record.topic),
    collocations: normalizeStringArray(record.collocations),
    usageNote: normalizeText(record.usageNote),
  };
}

export function validateVocabularyRecord(record, { recordIndex = null } = {}) {
  if (!isPlainObject(record)) {
    return {
      valid: false,
      errors: [
        createValidationError({
          field: 'record',
          code: 'INVALID_RECORD_TYPE',
          message: `${getRecordLabel(null, recordIndex)}: vocabulary record must be a plain object.`,
          recordIndex,
        }),
      ],
      normalized: null,
    };
  }

  const errors = [];
  const label = getRecordLabel(record, recordIndex);

  for (const fieldName of REQUIRED_VOCABULARY_FIELDS) {
    const value = record[fieldName];
    if (value === undefined || value === null || (typeof value === 'string' && value.trim() === '')) {
      errors.push(
        createValidationError({
          field: fieldName,
          code: 'MISSING_REQUIRED_FIELD',
          message: `${label}: missing required field "${fieldName}".`,
          record,
          recordIndex,
        })
      );
      continue;
    }

    if (typeof value !== 'string') {
      errors.push(
        createValidationError({
          field: fieldName,
          code: 'INVALID_STRING_FIELD',
          message: `${label}: field "${fieldName}" must be a non-empty string.`,
          record,
          recordIndex,
        })
      );
    }
  }

  if (isNonEmptyString(record.id) && !isValidFirestoreDocumentId(record.id)) {
    errors.push(
      createValidationError({
        field: 'id',
        code: 'INVALID_FIRESTORE_ID',
        message: `${label}: field "id" cannot contain "/" or equal "." or "..".`,
        record,
        recordIndex,
      })
    );
  }

  if (
    typeof record.level === 'string' &&
    record.level.trim() !== '' &&
    !isValidCefrLevel(record.level)
  ) {
    errors.push(
      createValidationError({
        field: 'level',
        code: 'INVALID_CEFR_LEVEL',
        message: `${label}: invalid CEFR level "${record.level}". Expected one of ${CEFR_LEVELS.join(', ')}.`,
        record,
        recordIndex,
      })
    );
  }

  if (record.wordForms !== undefined && record.wordForms !== null) {
    if (!Array.isArray(record.wordForms)) {
      errors.push(
        createValidationError({
          field: 'wordForms',
          code: 'INVALID_ARRAY_FIELD',
          message: `${label}: "wordForms" must be an array of word-form objects.`,
          record,
          recordIndex,
        })
      );
    } else {
      record.wordForms.forEach((entry, idx) => {
        errors.push(
          ...validateWordFormEntry(entry, idx, { record, recordIndex })
        );
      });
    }
  }

  for (const arrayField of ['synonyms', 'antonyms', 'collocations']) {
    errors.push(...validateOptionalStringArrayField(record, arrayField, recordIndex));
  }

  for (const textField of OPTIONAL_VOCABULARY_TEXT_FIELDS) {
    const val = record[textField];
    if (val !== undefined && val !== null && typeof val !== 'string') {
      errors.push(
        createValidationError({
          field: textField,
          code: 'INVALID_OPTIONAL_TEXT_FIELD',
          message: `${label}: optional field "${textField}" must be a string when provided.`,
          record,
          recordIndex,
        })
      );
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    normalized: errors.length === 0 ? normalizeVocabularyRecord(record) : null,
  };
}

export function findDuplicateVocabularyIds(records = []) {
  if (!Array.isArray(records)) {
    return [];
  }

  const firstSeenById = new Map();
  const duplicates = [];

  records.forEach((record, index) => {
    if (!isPlainObject(record) || !isNonEmptyString(record.id)) {
      return;
    }

    const id = record.id.trim();
    if (!firstSeenById.has(id)) {
      firstSeenById.set(id, index);
      return;
    }

    const firstIndex = firstSeenById.get(id);
    duplicates.push(
      createValidationError({
        field: 'id',
        code: 'DUPLICATE_ID',
        message: `${getRecordLabel(record, index)}: duplicate vocabulary id "${id}" (first seen at record #${firstIndex}).`,
        record,
        recordIndex: index,
      })
    );
  });

  return duplicates;
}

export function findDuplicateWordsInSameLevel(records = []) {
  if (!Array.isArray(records)) {
    return [];
  }

  const firstSeenByLevelWord = new Map();
  const duplicates = [];

  records.forEach((record, index) => {
    if (
      !isPlainObject(record) ||
      !isNonEmptyString(record.word) ||
      !isValidCefrLevel(record.level)
    ) {
      return;
    }

    const normalizedWord = record.word.trim().toLowerCase();
    const levelWordKey = `${record.level}::${normalizedWord}`;

    if (!firstSeenByLevelWord.has(levelWordKey)) {
      firstSeenByLevelWord.set(levelWordKey, index);
      return;
    }

    const firstIndex = firstSeenByLevelWord.get(levelWordKey);
    duplicates.push(
      createValidationError({
        field: 'word',
        code: 'DUPLICATE_WORD_IN_LEVEL',
        message: `${getRecordLabel(record, index)}: duplicate word "${record.word.trim()}" in CEFR level ${record.level} (first seen at record #${firstIndex}).`,
        record,
        recordIndex: index,
      })
    );
  });

  return duplicates;
}

export function validateVocabularyCollection(records) {
  if (!Array.isArray(records)) {
    return {
      valid: false,
      totalRecords: 0,
      validCount: 0,
      invalidCount: 0,
      errors: [
        createValidationError({
          field: 'collection',
          code: 'INVALID_COLLECTION_TYPE',
          message: 'Vocabulary collection must be an array of vocabulary records.',
        }),
      ],
      duplicateIds: [],
      duplicateWordsByLevel: [],
    };
  }

  const recordErrors = [];
  let validCount = 0;
  let invalidCount = 0;

  records.forEach((record, index) => {
    const result = validateVocabularyRecord(record, { recordIndex: index });
    if (result.valid) {
      validCount += 1;
    } else {
      invalidCount += 1;
      recordErrors.push(...result.errors);
    }
  });

  const duplicateIds = findDuplicateVocabularyIds(records);
  const duplicateWordsByLevel = findDuplicateWordsInSameLevel(records);
  const errors = [...recordErrors, ...duplicateIds, ...duplicateWordsByLevel];

  return {
    valid: errors.length === 0,
    totalRecords: records.length,
    validCount,
    invalidCount,
    errors,
    duplicateIds,
    duplicateWordsByLevel,
  };
}
