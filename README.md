# chem-generic-ui
[![npm version](https://img.shields.io/npm/v/chem-generic-ui)](https://www.npmjs.com/package/chem-generic-ui)
[![Downloads](https://img.shields.io/npm/dm/chem-generic-ui)](https://www.npmjs.com/package/chem-generic-ui)
[![DOI](https://img.shields.io/badge/DOI-10.5281%2Fzenodo.8305318-blue)](https://doi.org/10.5281/zenodo.8305318)

**chem-generic-ui** is a React component library for building schema-driven scientific and laboratory applications. It provides dynamic form and table builders for complex data-driven interfaces.

It is used in the [Chemotion LabIMotion](https://github.com/LabIMotion/labimotion) ecosystem for constructing structured datasets, element forms, and table-based layouts; that repository gives the full picture of how the pieces fit together.

## Installation

```bash
npm install chem-generic-ui
# or
yarn add chem-generic-ui
```

The host application provides these peer dependencies:

- `react` and `react-dom` (`>=17.0.0 <19.0.0`)
- `ag-grid-community` and `ag-grid-react` (`>=33.0.0 <34.0.0`)

## Host application setup

### AG Grid module registration

Since version 2.3.0, chem-generic-ui no longer registers AG Grid modules itself. Register them once in your application entry point, before rendering any chem-generic-ui component that contains a grid:

```js
import { ModuleRegistry, AllCommunityModule } from 'ag-grid-community';

ModuleRegistry.registerModules([AllCommunityModule]);
```

Without this, AG Grid throws error #200 ("unable to use … as the module is not registered") when a grid component mounts.

## Used in Chemotion LabIMotion

<img src="https://labimotion.github.io/assets/images/labimotion_logo.png" alt="LabIMotion Logo" width="300" />

chem-generic-ui draws the template Designer and the record forms of [Chemotion LabIMotion](https://github.com/LabIMotion/labimotion), which lets the Chemotion ELN hold custom elements, segments and datasets. A few of the components you meet there:

- **Field types**: text, number with decimal precision, min/max limits and scientific notation, single and multiple select, ontology terms from a controlled tree, users from the host's user directory, date-time ranges, and values with units that convert when you switch the unit.
- **Formulas**: fields and table columns that calculate their value from other fields.
- **Tables**: rows of structured data, with samples, molecules and other records dragged into a row.
- **Layer layout**: layer groups, layer titles built from the values entered, layers and fields shown or hidden by conditions, and workflows that lead through the layers step by step.

### See it in action

Chemotion LabIMotion puts these components to work on real lab data. Start at the [LabIMotion repository](https://github.com/LabIMotion/labimotion), read the [documentation](https://www.chemotion.net/docs/labimotion), and follow new features on the [LabIMotion blog](https://labimotion.github.io/blog/categories/preview).

## Support and community

If you have questions, comments, or suggestions, the best place to share them is in the [Discussions](https://github.com/LabIMotion/chem-generic-ui/discussions) section. We welcome your feedback and participation!

## License

chem-generic-ui is licensed under the [GNU Affero General Public License v3.0](LICENSE).
