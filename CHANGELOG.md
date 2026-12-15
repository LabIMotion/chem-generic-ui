# Chem-Generic-UI Changelog

## [2.3.2]

### Bug Fixes
- Fixed new and reloaded records taking their layer groups and restrictions from an unreleased template draft instead of the latest release.
- Fixed drag-and-drop failing to start on long lists.
- Fixed Element names with digits, spaces, hyphens or other characters being accepted; a name must be 3 to 10 lowercase letters.
- Fixed formulas on older templates showing scaled results when a field's default unit is not the quantity's reference unit.
- Fixed a layer or field showing while the field that unlocks it is hidden.
- Fixed an unsaved segment's table offering Current/Split/Copy when a Sample is dropped into a Link Sample column.
- Fixed dark header text on coloured layers in the Arrange dialog.

### Chores
- Improved form performance on large records.
- Dependency upgrades.

## [2.3.0]

### Breaking Changes
- Host applications must now register AG Grid modules themselves before rendering any grid; see the README for setup.

### Features and Enhancements
- The layer menu is now a dialog instead of a dropdown, so its actions stay reachable no matter where the layer sits on the page.
- All dialogs are now vertically centered with consistent spacing.
- The field menu is also now a dialog, matching the layer menu.
- Date-Time Range fields support years as a duration unit.

### Bug Fixes
- Fixed the Link Element drag-and-drop list wrongly accepting an unsupported target type.
- Fixed modal footer spacing being overridden by the host application's styles.
- Fixed multi-select chips collapsing to a count after only two instead of filling the row.
- Fixed a crash clicking the Default Unit button on a system-defined sub-field.
- Fixed a system-defined table column losing its entered value when its default unit changed.
- Fixed temperature columns relabeling their unit without converting the value.
- Fixed restriction conditions on ontology-select fields not accepting an empty value.
- Fixed a stale value remaining after re-assigning an Ontology Select field's source term.
- Fixed the Work Area and Preview staying open after their template was deleted.
- Fixed a crash editing a table field when a row was missing stored data for a column.
- Fixed noticeable typing lag in the Work Area on large templates.
- Fixed Reload shifting a table cell's unit even when the template had not changed.
- Fixed a crash closing a column editor or restriction dialog before its grid finished loading.

### Chores
- Dependency upgrades.

## [2.2.0]
> 2026-03-25

### Features and Enhancements
- `Overview Map`: provides a visual dashboard at the top of your form to track data entry progress and streamline navigation
- Auto-expand the first group by default.
- Refined wording across the UI for clarity.

### Bug Fixes
- Fixed an issue where templates could not be saved as drafts after being imported into the Work Area.

### Chores
- Migrated build tooling to **Vite**.
- Configured external dependencies with conditional minify and sourcemap options for builds.
- Bumped GitHub Actions versions to resolve the Node.js 20 deprecation warnings.
- Dependency upgrades.

## [2.1.1]

### Security
- Replaced `eval()` usage to resolve CSP issues.

### Chores
- Refactored: extracted `ElementLink` to prevent unnecessary re-renders.
- Refactored: converted React function components to function declarations.
- Bumped `webpack` (dev dependency).

## [2.1.0]

### Features and Enhancements
- **Source Reference** feature for Generic Datasets.
- **Dynamic Layer Display Names** feature.
- **Group layers** feature: Layer grouping to manage multiple layers as a single unit.
- Set restriction values based on field type and assignment.
- New Restriction Settings UI.
- Default information feature in Generic Datasets.
- Enhanced saving validation for Generic Elements to consider field visibility.
- Default reference element information feature in Generic Datasets.
- Template submission support.
- Contextual information and identifiers for Generic Datasets.
- Support for linking Samples in Generic Segments.
- Resizable Work Area.
- SMILES as the default output in **Export table data** functionality when linked Samples exist.
- (UI) Dropdowns automatically flip direction based on available space.
- (UI) Updated unit button size to *small*.
- **Export table data** to XLSX format feature.
- Element associations in Generic Datasets.
- System Units: Pressure, Power, and Volume (Electrochemical and Material Science).
- Sample associations in Generic Datasets.
- Added links to textual descriptions.
- Extended Generic Element identifier to 10 characters.
- Improved color selection UI for layer attributes.
- Sorted element association lists for better usability.
- Edit Mode for data exchange.
- Added controls to support the MoleculeArchive platform.
- Version information summary.
- Column reordering via UI in Designer table fields.
- (UI) Added search icon to **Quick Filter**.
- (UI) Moved **Quick Filter** to the top of the page.
- Display template version information in the MyDB view.
- Introduced components with built-in unit conversion utilities for developers.
- Improved layer collapse/expand button style.

### Bug Fixes
- Fixed an issue with validation of element for required fields with visibility.
- Fixed an issue where adding a Reaction to a Generic Segment failed after the UI refactor.
- Fixed layer styles being overridden by external styles.
- Fixed `useDnD` not being recognized.
- Fixed creation issue (database ancestry changes) caused by library upgrade.
- Fixed default values not applying correctly for Multiple Selection fields in the Designer.
- Fixed the text-formula field not working in the Designer.
- Fixed intermittent disappearance of the scrollbar on the Designer page.
- Fixed datetime field styles being overridden by external wrappers.
- Fixed **Quick Filter** reset not working.
- Fixed input losing focus after entering one character in Designer select fields.
- Fixed incorrect ordering numbers on version list.

### Chores
- Refined placeholder text color.
- Renamed:
  - Drag Element → Link Element
  - Drag Molecule → Link Molecule
  - Drag Sample → Link Sample
- Refactored button implementation by introducing a shared tooltip button component.
- Refactored the revision modal.
- Added index for efficient querying.
- Added safer parsing when converting text to links.
- Removed unused properties, styles and components.
- Removed custom datepicker styles due to a library upgrade.
- Migrated utility functions to `pureUtils` for better organization.
- Node.js version upgrade.
- Dependency upgrades and test coverage improvements.



## [2.0.0]
> 2025-03-25

This is a major release and includes a breaking change.

* Features and enhancements:
  * Upgraded the main UI component, introducing a breaking change with react-bootstrap. Please note that this version is only compatible with ELN version using react-bootstrap v2.
  * Added new units ([#43](https://github.com/LabIMotion/labimotion/issues/43)).
  * Introduced a new form layout for **Designer**.
  * Introduced a new field type, `Select (Multiple)`, for **Designers**; the multiple selections feature is now supported.
  * Introduced the `Arrange Layers` and `Arrange Fields` feature for reordering the layers and fields.
  * Expanded the `LabIMotion Vocabulary (Lab-Vocab)`, more vocabularies are added.
  * Template version information is now available for **Users**.
  * Introduced the `Quick Filter` feature for **Designers**.
  * Set the first layer to be expanded by default for improved usability.
  * Added a feature allowing **User** to collapse or expand all layers with a single click.
  * Metadata Auto Mapper: Automatically prioritises the retrieval of parameters from Bruker's primary files.

  For more details, see the [Discussion](https://github.com/LabIMotion/labimotion/discussions/39).

  * LabIMotion Vocabulary (Lab-Vocab).
    * [Concept of LabIMotion Vocabulary (Lab-Vocab)](https://doi.org/10.5281/zenodo.13881070)
  * Standard Layer.
  * User Interface Foundation.
  * Extract "other solvent" for dataset.

  For more details, see the [Discussion](https://github.com/LabIMotion/labimotion/discussions/37).

* Bug fixes:
  * Fixed an issue where the links for `Drag Element` and `Drag Sample` would vanish. ([#42](https://github.com/LabIMotion/labimotion/issues/42))
  * Fixed an issue where the `Record Time` text would disappear. ([#40](https://github.com/LabIMotion/labimotion/issues/40))
  * Fixed an issue where an unexpected page was dislayed when no dataset existed for the CV case.
  * Fixed an issue where the selection was not working in the dataset after the library upgrade.
  * Fixed an issue where the new selection list does not immediately reflect in the table after the library upgrade.
  * Fixed a JavaScript warning related to the missing key prop for unique elements.

* Chores:
  * Updated library dependencies.

#### Note: The planned 1.5.0 release was postponed due to dependencies in a consuming project. All updates from 1.5.0 are included in 2.0.0, along with additional features and a breaking change.

## [1.4.9]
> 2024-11-11

* Features and enhancements:
  * Introduced the `Workflow for Segement` feature.
  * Given the default wording 'Learn more' for the Designer Helper.

* Bug fixes:
  * Fixed an issue where an extra line was created in the CV template.
  * Resolved a page-breaking error that occurred when reloading the template.
  * Fixed an incorrect layout with the "datetime-range" type field.
  * Corrected the layout problem for columns with the "hasOwnLine" attribute enabled.

* Chores:
  * Bumped webpack from 5.86.0 to 5.94.0.
  * Bumped micromatch from 4.0.5 to 4.0.8.

## [1.4.0]
> 2024-08-22

* Features and enhancements:
  * Added image preview feature for the "Upload" type field when the uploaded file is an image.
  * Introduced the `Drag Reaction to Element` feature for users.
  * Introduced the feature to use the drag-and-drop functionality to arrange the layer or field order.
  * Auto-mapping CV dataset data to reaction description.
  * Added the ability for users to record their work steps and visualize them as a flow diagram.
  * Refactored the "Date-Time" component in the layer header.
  * Style: Better view size for template hub.
  * Style: Aligned field styles for better consistency.
  * Style: Selection options style to be vertically aligned.

* Chores:
  * Bumped ejs from 3.1.9 to 3.1.10
  * Bumped ws from 7.5.9 to 7.5.10
  * Bumped braces from 3.0.2 to 3.0.3
  * Upgraded ag-grid to 32.0.1
  * Upgraded nodejs to 18.20.3
  * Upgraded yarn to 1.22.22

## [1.3.0]
> 2024-04-24

* Features and enhancements:
  * Introduce new options to restriction setting for designer
  * Introduce the customized field name based on certain conditions for designer
  * Introduce the default unit feature for designer
  * Introduce the element export function in docx format for user
  * Dynamic field columns for designer
  * Export and import klass and its template within the same instance or across instances for designer
  * Add error handling on export and import klass and its template function
  * Add helpers for designer

* Bug fixes:
  * Fix missing options for drag sample
  * Fix dynamic column width issue
  * Re-label datetime range
  * Rename button title

* Chores:
  * Upgrade generic-ui-core
  * Bump follow-redirects from 1.15.4 to 1.15.6
  * Bump webpack-dev-middleware from 5.3.3 to 5.3.4
  * Upgrade node
  * Bump express from 4.18.2 to 4.19.2
  * Upgrade yarn 1.22.19

## [1.1.2]
> 2024-02-29

* Features and enhancements:
  * Introduced the feature to set the match option on the restriction setting.

* Bug fixes:
  * Fixed the issue with the restriction is not functioning properly in the initial view of template.

## [1.1.1]
> 2024-01-30

* Features and enhancements:
  * Introduced read-only attribute to text field
  * Introduced the feature to drag an element sample to a segment

* Bug fixes:
  * Encoding the service URL
  * Missing "Assign to Element" when copying a segment

* Chores:
  * Prototype Pollution in Lodash
  * Updated README
  * Bump follow-redirects from 1.15.2 to 1.15.4
  * Upgraded puma from 5.6.8 to 5.6.9
  * Upgraded follow-redirects from 1.15.5 to 1.16.0

## [1.1.0]

* Features and enhancements:
  * Introduced the feature to associate template with Ontology Term. Check the video [here](https://youtu.be/ZJlUtO4DCao?list=PLZoVOhxCsajnl5_tveYUvtD0Y57devzdn).

## [1.0.12]
> 2024-01-09

* Bug fixes:
  * Breaking page while reload the undefined template

* Chores:
  * Bump @adobe/css-tools from 4.3.1 to 4.3.2
  * Bump @babel/traverse from 7.22.5 to 7.23.2
  * Bump follow-redirects from 1.15.2 to 1.15.4

## [1.0.11]
> 2023-11-13

* Features and enhancements:
  * Drag element sample to segment

* Chores:
  * Bump postcss from 8.4.24 to 8.4.31
