# Stellar

[![Node](https://img.shields.io/badge/-Node.js-808080?logo=node.js&colorA=404040&logoColor=66cc33)](https://www.npmjs.com/package/preferred-node-version)
![Angular](https://img.shields.io/badge/angular-%23DD0031.svg?logo=angular&logoColor=white)
[![pyodide](https://img.shields.io/badge/works_on-pyodide-%237303fc)](https://pyodide.org/en/stable/index.html)
[![MPL-2.0 License](https://img.shields.io/badge/license-MPL_2.0-blue.svg)](https://www.mozilla.org/en-US/MPL/2.0/)


## Introduction

Stellar is the app based on mechaphlowers enables to perform offline every calculus available in mechaphlowers !  
Stellar is based on pyodide to enable execution of python in the browser.

## Installation
Installation process is described in the Developer guide/Installation section

### Development server  
Run `npm run start` for a dev server. Navigate to `http://localhost:4200/`. The application will automatically reload if you change any of the source files.

#### Code scaffolding  
Run `ng generate component component-name` to generate a new component. You can also use `ng generate directive|pipe|service|class|guard|interface|enum|module`.  
You can also use diminutives for your block generation.  
ex:
- `ng g c component-name` for `ng generate component-name`
- `ng g s service-name` for `ng generate service service-name`

#### Build  
Run `npm run build` to build the project. The build artifacts will be stored in the `dist/` directory.

#### Running unit tests  
Run `npm run test` to execute the unit tests.

#### Dependency security

Run `npm audit` after dependency updates; do not apply `npm audit fix --force`
without reviewing its proposed upgrades and downgrades.
`package-lock.json` must pass `npm ci` with two npm versions: npm 11 (bundled with the Node.js version in
`.nvmrc`, used by the GitHub CI, which rejects a lock file produced by npm 10 alone) and npm 10 (Node.js 22,
used by the Read the Docs build in `.readthedocs.yaml`, which rejects a lock file missing the optional peer
dependency entries that only npm 10 writes). Regenerate it with npm 11, then run
`npx -y npm@10 install --package-lock-only --ignore-scripts` (it only adds the missing entries), and check
`npm ci --dry-run` with both versions.
The `glob`, `minimatch`, `tar`, `semver` (`^7` only), `beasties`, and Vite overrides pin
patched versions used by the build, lint, and test tools (raise them when a new advisory
appears, then re-run `npm audit`). Only override within the major version the parents declare,
or to a release whose own dependencies are consistent: forcing `css-what`/`domutils` alone breaks
`beasties` at runtime, hence the `beasties` override (it ships a coherent set). Remove an override as soon as
the parent package (`@angular/build`, `workbox-build`...) ships the fix. The Nitro-specific esbuild override reuses the patched
version declared by this project. Keep the service worker build regression test
and the production build passing when changing these overrides.

The remaining low-severity `deepmerge` advisory (GHSA-gcqx-w48m-w2h4) has no
published patched version. Its affected development-tool parents are also
reported by npm; these alerts must not be hidden with a downgrade to an older
Workbox release. Recheck upstream fixes before removing this exception.

TypeDoc (documentation build only) is pinned to `minimatch` 10.2.6: `minimatch` 11 removed
`Minimatch.matchOne`, which TypeDoc 0.28 still calls. This keeps two moderate advisories
(GHSA-g3hv-75wg-m249 and GHSA-c859-jr93-m5j4, fixed only in `minimatch` 11, reported as the 2 remaining
`npm audit` findings) on the trusted glob patterns of the docs build.
Drop this nested override once a TypeDoc release supports `minimatch` 11.

#### SBOM (Software Bill of Materials)

Generate one CycloneDX 1.5 XML SBOM per ecosystem, covering the Angular (npm) and Python (`stellar-engine`) runtime dependencies (dev dependencies excluded):

```shell
npm run sbom:angular   # Angular only  -> sbom/sbom-angular.xml (from package-lock.json)
npm run sbom:python    # Python only   -> sbom/sbom-python.xml  (from stellar-engine/uv.lock)
```

The Python SBOM is produced by [`cyclonedx-py`](https://github.com/CycloneDX/cyclonedx-python) (run through `uvx`, or set `CYCLONEDX_PY`) on a temporary runtime-only environment installed from `stellar-engine/uv.lock`, so it does not rely on the experimental `uv export`.
The `sbom/` output folder (override with `SBOM_DIR`) is git-ignored.
Relative `SBOM_DIR` values are resolved from the directory where the command is invoked.
The scripts are not part of the CI.

#### Running local documentation

The documentation is built with Sphinx. First, go to the `docs-sphinx` folder and prepare the Python environment:

```shell
uv venv --python 3.13              # create a venv
source .venv/bin/activate          # activate it
uv pip install -r requirements.txt # install Sphinx and dependencies
```

You can now run `npm run docs` to build both languages, `npm run docs:en` / `npm run docs:fr` to build a single language, or `npm run autodocs:en` / `npm run autodocs:fr` to build and serve the documentation with live reload on changes (see `docs-sphinx/TRANSLATION.md` for details on the bilingual build).

By default the docs are titled "Stellar". Set the `SPHINX_APP_NAME` environment variable before building to customize the application name used throughout the generated documentation, e.g.:

```shell
SPHINX_APP_NAME="My App" npm run docs:en
```

#### Generate PDF documentation

The documentation can also be exported as a PDF using [Sphinx-SimplePDF](https://sphinx-simplepdf.readthedocs.io/en/latest/).  
After installing the Python dependencies described above, run:

```shell
cd docs-sphinx
# create, install, activate venv
make simplepdf
```

The generated PDF is written to `docs-sphinx/build/simplepdf/` folder.

To build both language PDFs and publish them where the app links to them (`dist/docs/<lang>/<app>_documentation.pdf`), run `npm run docs:pdf` after `npm run build`. Set `SPHINX_APP_NAME` to the same value as the `APP_NAME` used for the build so the file name matches the one the app expects. The Docker image does this automatically, with the `APP_NAME` build argument (default `Stellar`).

> **Note:** Sphinx-SimplePDF relies on [WeasyPrint](https://doc.courtbouillon.org/weasyprint/stable/first_steps.html), which requires native libraries. On Debian/Ubuntu install `libpango-1.0-0 libpangoft2-1.0-0 libharfbuzz-subset0`; on Fedora install `pango`; on macOS run `brew install pango`.
>
> If you get an error such as `pango_context_set_round_glyph_positions` not found, your system Pango is too old for the latest WeasyPrint. Pin WeasyPrint to a compatible version:
> ```shell
> uv pip install 'weasyprint==52.5'
> ```

#### Generate PowerPoint documentation

A PowerPoint export is available by converting the PDF produced by `make simplepdf`. This approach keeps the exact page layout while producing editable text boxes in PowerPoint. Run:

```shell
cd docs-sphinx
make pptx
```

Or, from the repository root:

```shell
npm run docs:pptx
```

The generated `.pptx` is written to `docs-sphinx/build/pptx/stellar_documentation.pptx`.

> **Note:** This requires `pymupdf` and `python-pptx`, already listed in `docs-sphinx/requirements.txt`.
