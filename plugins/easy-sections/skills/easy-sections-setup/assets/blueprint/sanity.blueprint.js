import {defineBlueprint, defineDocumentFunction} from '@sanity/blueprints'

const PROJECT_ID = '__PROJECT_ID__'
const DATASET = '__DATASET__'
const INSTANCE = '__INSTANCE__'

export default defineBlueprint({
  resources: [
    defineDocumentFunction({
      name: INSTANCE ? `easy-sections-${INSTANCE}` : 'easy-sections-generate',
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
