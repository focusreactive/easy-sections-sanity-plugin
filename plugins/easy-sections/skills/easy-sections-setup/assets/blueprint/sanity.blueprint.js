import {defineBlueprint, defineDocumentFunction} from '@sanity/blueprints'

const PROJECT_ID = '__PROJECT_ID__'
const DATASET = '__DATASET__'
// Only when another Easy Sections install listens on the same dataset: a short name that keeps the two apart
// (requests, the design-system document, the Function). The Studio plugin gets the same `instance`.
const INSTANCE = '__INSTANCE__'
// The Function's name must be unique in the Sanity project: a new function with the name of an existing one starts
// with that function's environment variables (another install's key, model and target type). Leave this empty: the
// name is then built from the dataset and the instance. Set it only to keep the name an earlier install already has.
const FUNCTION_NAME = '__FUNCTION_NAME__'

const functionName = FUNCTION_NAME || ['easy-sections', DATASET, INSTANCE].filter(Boolean).join('-').replace(/[^a-zA-Z0-9-]+/g, '-')

export default defineBlueprint({
  resources: [
    defineDocumentFunction({
      name: functionName,
      src: '__FUNCTION_DIR__',
      timeout: 900,
      memory: 1,
      event: {
        on: ['create'],
        filter: `_type == 'easySectionRequest' && !defined(status) && ${INSTANCE ? `instance == '${INSTANCE}'` : '!defined(instance)'}`,
        projection: '{_id, brief, variant, model, provider, instance, basedOn, attachments}',
        includeDrafts: false,
        resource: {type: 'dataset', id: `${PROJECT_ID}.${DATASET}`},
      },
    }),
  ],
})
