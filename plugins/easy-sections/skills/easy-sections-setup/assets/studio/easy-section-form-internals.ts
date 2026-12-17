// Easy Sections: three Studio form APIs the Content input needs to render a value's own Sanity input inline
// (`FormInput`) and to clean up a link's fields (`useFormCallbacks`, `FormCallbacksProvider`). Studio has no public
// replacement for them.
//
// Studio 6.28 and later (7 included) export them from the internal entry below; Studio 7 removed them from `sanity`.
// Studio 5 and Studio 6 before 6.28 have no such entry: there, the import is
//   export { FormCallbacksProvider, FormInput, useFormCallbacks } from "sanity";
// The internal entry does not follow semver: check this file after each Studio upgrade (a typecheck shows a change).
export { FormCallbacksProvider, FormInput, useFormCallbacks } from "sanity/_dangerously_use_private_internals_that_do_not_follow_semver/lazy";
