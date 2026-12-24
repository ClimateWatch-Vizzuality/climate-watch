/* eslint-disable no-confusing-arrow */
import { createSelector, createStructuredSelector } from 'reselect';
import isEmpty from 'lodash/isEmpty';
import { useSlug } from 'utils/utils';
import {
  getGhgEmissionDefaultSlugs,
  toPlural,
  replaceSubscript
} from 'utils/ghg-emissions';
import { sortLabelByAlpha } from 'utils/graphs';
import { getEmbedConfig } from 'utils/embed';
import {
  GAS_AGGREGATES,
  TOP_EMITTERS_OPTION,
  GHG_CALCULATION_OPTIONS,
  CHART_TYPE_OPTIONS,
  SUBNATIONAL_SOURCE_NAMES
} from 'data/constants';

import {
  getMeta,
  getRegions,
  getCountries,
  getSources,
  getSelection
} from './ghg-emissions-selectors-get';

const DEFAULTS = {
  breakBy: 'countries',
  calculation: GHG_CALCULATION_OPTIONS.ABSOLUTE_VALUE.value,
  chartType: 'area'
};

const getOptionSelectedFunction = filter => (options, selected) => {
  if (!options) return null;
  if (!selected) {
    const defaultOption = options.find(b => b.value === DEFAULTS[filter]);
    return defaultOption || options[0];
  }

  if (filter === 'breakBy') {
    return options.find(
      o => o.value === selected || selected.startsWith(o.value) // to support legacy URL
    );
  }

  const option = options.find(o => o.value === selected || o.name === selected);
  // An address saved years ago can carry a source id that no longer exists
  // (source=31): fall back to the default instead of loading forever.
  if (!option && filter === 'source') return options[0];
  return option;
};

// Sources selectors
const getSourceOptions = createSelector([getSources], sources => {
  if (!sources) return null;

  return sources.map(source => ({
    name: source.name,
    label: source.label,
    value: String(source.value)
  }));
});

const getSourceSelected = createSelector(
  [getSourceOptions, getSelection('source')],
  getOptionSelectedFunction('source')
);

// Calculation selectors
const getCalculationOptions = () =>
  Object.keys(GHG_CALCULATION_OPTIONS).reduce(
    (acc, key) =>
      acc.concat({
        label: GHG_CALCULATION_OPTIONS[key].label,
        value: GHG_CALCULATION_OPTIONS[key].value
      }),
    []
  );

export const getIsSubnationalSource = createSelector(
  [getSourceSelected],
  sourceSelected => {
    if (!sourceSelected) return false;
    return SUBNATIONAL_SOURCE_NAMES.includes(sourceSelected.name);
  }
);

// BreakBy selectors
const breakByOptions = isSubnational => [
  {
    label: isSubnational ? 'Subnational' : 'Countries',
    value: 'countries'
  },
  {
    label: isSubnational ? 'Country' : 'Regions',
    value: 'regions'
  },
  {
    label: 'Sectors',
    value: 'sector'
  },
  {
    label: 'Gases',
    value: 'gas'
  }
];

const getBreakByOptions = createSelector(
  [getIsSubnationalSource],
  breakByOptions
);

// Filtered calculation selectors
const getFilteredCalculationOptions = createSelector(
  [getCalculationOptions, getSourceSelected],
  (calculationOptions, sourceSelected) => {
    if (!calculationOptions || !sourceSelected) return null;
    if (sourceSelected.name === 'UNFCCC_NAI') {
      return calculationOptions.filter(
        ({ value }) => value !== GHG_CALCULATION_OPTIONS.CUMULATIVE.value
      );
    }
    return calculationOptions;
  }
);

export const getCalculationSelected = createSelector(
  [
    getFilteredCalculationOptions,
    getSelection('calculation'),
    getSelection('breakBy')
  ],
  (options, selected, breakBySelected) => {
    if (!options) return null;
    const defaultOption = options.find(
      ({ value }) => value === DEFAULTS.calculation
    );
    if (!selected) {
      const breakByArray = breakBySelected && breakBySelected.split('-');
      if (breakByArray && breakByArray[1]) {
        return options.find(
          o => o.value === breakByArray[1] // to support legacy URLs
        );
      }
      return defaultOption || options[0];
    }
    const selectedCalculation = options.find(o => o.value === selected);
    return selectedCalculation || defaultOption;
  }
);

export const getBreakByOptionSelected = createSelector(
  [
    getBreakByOptions,
    getSelection('breakBy'),
    getSelection('location'),
    getRegions
  ],
  (options, selected, locations, regions) => {
    const option = getOptionSelectedFunction('breakBy')(options, selected);
    // Addresses saved before "show data by regions" required a region carry
    // breakBy=regions with a list of countries. The site answers with a
    // message that tells the reader which filter to change; an embed without
    // filters has nothing to change, so it draws the countries.
    const embed = getEmbedConfig();
    if (
      option &&
      option.value === 'regions' &&
      embed.isStreamlined &&
      !embed.showFilters &&
      locations &&
      regions &&
      regions.length
    ) {
      const regionIsos = regions.map(r => r.iso_code3).concat('TOP');
      const hasRegion = locations.split(',').some(l => regionIsos.includes(l));
      if (!hasRegion) return options.find(o => o.value === 'countries');
    }
    return option;
  }
);

const getBreakBySelected = createSelector(
  [getBreakByOptionSelected],
  breakBySelected => {
    if (!breakBySelected) return null;
    const selected = breakBySelected.value.split('-')[0];
    const isRegions = selected === 'regions';
    return {
      modelSelected: ['countries', 'regions'].includes(selected)
        ? 'regions'
        : selected,
      isRegions
    };
  }
);

export const getModelSelected = createSelector(
  getBreakBySelected,
  breakBySelected => (breakBySelected && breakBySelected.modelSelected) || null
);
export const getMetricSelected = createSelector(
  [getCalculationSelected],
  calculationSelected =>
    (calculationSelected && calculationSelected.value) || null
);
export const getIsRegionAggregated = createSelector(
  getBreakBySelected,
  breakBySelected => (breakBySelected && breakBySelected.isRegions) || null
);

const filterOptionsBySource = field =>
  createSelector([getMeta, getSourceSelected], (meta, sourceSelected) => {
    if (isEmpty(meta) || !sourceSelected) return null;
    const fieldOptions = meta[field];
    const sourceValue = sourceSelected.value;
    const sourceMeta = meta.data_source.find(
      s => String(s.value) === sourceValue
    );
    const allowedIds = sourceMeta[field];
    return fieldOptions.filter(o => allowedIds.includes(o.value));
  });

const getFieldOptions = field =>
  createSelector([filterOptionsBySource(field)], filteredOptions => {
    if (!filteredOptions) return [];
    const fieldOptions = filteredOptions;
    return sortLabelByAlpha(fieldOptions);
  });

const getRegionOptions = createSelector(
  [
    getRegions,
    getSourceSelected,
    getFieldOptions('location'),
    getCountries,
    getIsSubnationalSource
  ],
  (regions, sourceSelected, options, countries, isSubnational) => {
    if (!regions || !sourceSelected) return null;
    const regionOptions = isSubnational ? [] : [TOP_EMITTERS_OPTION];
    const updatedRegions = isSubnational
      ? countries.filter(c => c.iso_code3 === 'USA')
      : regions;
    updatedRegions.forEach(region => {
      if (
        !isSubnational &&
        ((sourceSelected.name.startsWith('UNFCCC') &&
          region.iso_code3 === 'WORLD') ||
          !region.ghg_sources ||
          !region.ghg_sources.includes(sourceSelected.name))
      ) {
        return;
      }
      const regionMembers =
        region.members && region.members.map(m => m.iso_code3);
      const regionCountries =
        region.members &&
        region.members
          .filter(
            m => isSubnational || m.ghg_sources.includes(sourceSelected.name)
          )
          .map(country => ({
            label: country.wri_standard_name,
            iso: country.iso_code3
          }));

      regionOptions.push({
        label: region.wri_standard_name,
        value: region.iso_code3,
        iso: region.iso_code3,
        expandsTo: regionMembers,
        regionCountries,
        groupId: 'regions'
      });
    });

    const countryOptions = [];
    const regionISOs = regionOptions.map(r => r.iso);

    options.forEach(d => {
      if (!regionISOs.includes(d.iso)) {
        countryOptions.push({
          ...d,
          value: d.iso,
          groupId: 'countries'
        });
      }
    });
    // eslint-disable-next-line no-confusing-arrow
    const sortedRegions = sortLabelByAlpha(regionOptions).sort(x =>
      x.value === 'TOP' ? -1 : 0
    );

    return sortedRegions.concat(sortLabelByAlpha(countryOptions));
  }
);

const getSectorOptions = createSelector(
  [getFieldOptions('sector')],
  options => {
    if (!options || isEmpty(options)) return null;
    const hasChildren = d => options.some(o => o.parentId === d.value);
    const aggregatesComesFirst = o => (o.groupId === 'totals' ? -1 : 0);

    const sectors = options
      .filter(s => !s.parentId)
      .map(d => ({
        label: d.label,
        value: d.value,
        expandsTo: d.aggregatedSectorIds,
        groupParent: hasChildren(d) ? String(d.value) : null,
        optGroup: isEmpty(d.aggregatedSectorIds) ? 'sectors' : 'totals'
      }))
      .sort(aggregatesComesFirst);

    const subsectors = options
      .filter(s => s.parentId)
      .map(d => ({
        label: d.label,
        value: d.value,
        group: String(d.parentId)
      }));
    return [...sectors, ...subsectors];
  }
);

const getGasOptions = createSelector([getFieldOptions('gas')], options => {
  if (!options) return [];
  const valueByLabel = g =>
    (options.find(opt => replaceSubscript(opt.label) === g) || {}).value;

  return options.map(o => ({
    ...o,
    expandsTo:
      GAS_AGGREGATES[o.label] &&
      GAS_AGGREGATES[o.label].map(valueByLabel).filter(v => v)
  }));
});

const getChartTypeOptions = () => CHART_TYPE_OPTIONS;

export const getOptions = createStructuredSelector({
  sources: getSourceOptions,
  chartType: getChartTypeOptions,
  breakBy: getBreakByOptions,
  calculation: getFilteredCalculationOptions,
  regions: getRegionOptions,
  sectors: getSectorOptions,
  gases: getGasOptions
});

const getDefaults = createSelector(
  [getSourceSelected, getMeta],
  (sourceSelected, meta) => {
    if (!sourceSelected || !meta) return null;
    return getGhgEmissionDefaultSlugs(sourceSelected, meta);
  }
);

const isIncluded = (field, selectedValues, filter) => {
  const slugIncluded = selectedValues.includes(useSlug(filter.label));
  const valueOrIsoInclude =
    selectedValues.includes(String(filter.value)) ||
    selectedValues.includes(filter.iso_code3);

  return {
    location: valueOrIsoInclude,
    gas: slugIncluded,
    sector: slugIncluded
  }[field];
};

export const getFiltersSelected = field =>
  createSelector(
    [getOptions, getSelection(field), getDefaults],
    (options, selected, defaults) => {
      if (!options || !defaults) return null;
      const fieldOptions =
        field === 'location' ? options.regions : options[toPlural(field)];
      const defaultSelection =
        defaults && defaults[field] && String(defaults[field]);

      // empty filter selected deliberately
      if (selected === '') return [];
      const filtersFor = selection =>
        (selection &&
          fieldOptions.filter(filter =>
            isIncluded(field, selection.split(','), filter)
          )) ||
        [];
      const selectedFilters = filtersFor(selected || defaultSelection);
      // An address saved years ago can name a sector or gas that has since
      // been renamed (sectors=total-including-lucf): use the default instead
      // of waiting forever for a selection that matches nothing.
      if (selected && !selectedFilters.length && field !== 'location') {
        return filtersFor(defaultSelection);
      }
      return selectedFilters;
    }
  );

// Metrics that can only be drawn as lines
const LINE_ONLY_CALCULATIONS = ['PER_CAPITA', 'PER_GDP', 'PERCENTAGE_CHANGE'];

export const getChartTypeSelected = createSelector(
  [getChartTypeOptions, getSelection('chartType'), getSelection('calculation')],
  (options, selected, calculation) => {
    // With no chart type in the address, a per capita, per GDP or percentage
    // change view opens as a line chart instead of an error message.
    if (!selected && LINE_ONLY_CALCULATIONS.includes(calculation)) {
      return options.find(o => o.value === 'line');
    }
    return getOptionSelectedFunction('chartType')(options, selected);
  }
);

export const getOptionsSelected = createStructuredSelector({
  sourcesSelected: getSourceSelected,
  regionsSelected: getFiltersSelected('location'),
  sectorsSelected: getFiltersSelected('sector'),
  gasesSelected: getFiltersSelected('gas'),
  breakBySelected: getBreakByOptionSelected,
  calculationSelected: getCalculationSelected,
  chartTypeSelected: getChartTypeSelected
});

export const getDynamicSEOTitlePart = createSelector(
  [getOptionsSelected],
  selectedOptions => {
    if (!selectedOptions) return '';
    const regionLabels = selectedOptions.regionsSelected
      ? selectedOptions.regionsSelected.map(r => r && r.label).join(', ')
      : '';
    const sectorsLabels = selectedOptions.sectorsSelected
      ? selectedOptions.sectorsSelected.map(s => s && s.label).join(', ')
      : '';
    if (!regionLabels || !sectorsLabels) return '';
    return `${regionLabels} | ${sectorsLabels}`;
  }
);
