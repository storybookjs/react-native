# Optional peer loaders

Each file here requires one optional peer inside a try block and nothing else. They are copied to
`dist/optional-peers` as they are, not bundled into `dist/index.js`.

Metro before 0.82.5 (React Native 0.78 and older, and 0.79 with an older Metro in the lockfile)
drops an optional dependency that isn't installed from the module's dependency map without
leaving a gap, so every later `require` in that module loads the wrong module. With the requires in
`dist/index.js`, a missing peer stopped the app from starting (`Requiring unknown module
"undefined"`). On its own in a module, the missing peer can only affect its own `require`, which
throws and is caught.

The require must be written directly inside the try block (Metro and webpack only treat a require
as optional when it's lexically inside one).
