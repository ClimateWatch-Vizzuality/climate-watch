import { PureComponent, createElement } from 'react';
import { connect } from 'react-redux';
import { withRouter } from 'react-router';
import PropTypes from 'prop-types';
import qs from 'query-string';
import castArray from 'lodash/castArray';
import { handleAnalytics } from 'utils/analytics';
import { isCountryIncluded } from 'app/utils';
import { getLocationParamUpdated } from 'utils/navigation';
import { navigateFromChart } from 'utils/embed';
import { IGNORED_COUNTRIES_ISOS } from 'data/ignored-countries';
import { actions as fetchActions } from 'pages/lts-explore';
import { actions as modalActions } from 'components/modal-metadata';
import { actions as pngModalActions } from 'components/modal-png-download';
import exploreMapActions from 'components/ndcs/shared/explore-map/explore-map-actions';
import { getHoverIndex } from 'components/ndcs/shared/utils';
import { getIsShowEUCountriesChecked } from 'components/ndcs/shared/explore-map/explore-map-selectors';

import Component from './lts-explore-map-component';
import {
  getMapIndicator,
  getPathsWithStyles,
  getISOCountries,
  getLinkToDataExplorer,
  getEmissionsCardData,
  getLegend,
  getSummaryCardData,
  getCategories,
  getCategoryIndicators,
  getSelectedCategory,
  getTooltipCountryValues,
  getDonutActiveIndex,
  getPngSelectionSubtitle,
  getLocations,
  getSelectedLocations,
  getMetadata
} from './lts-explore-map-selectors';

const actions = {
  ...fetchActions,
  ...modalActions,
  ...exploreMapActions,
  ...pngModalActions
};

const mapStateToProps = (state, { location }) => {
  const { data, loading } = state.LTS;
  const { countries } = state;
  const search = qs.parse(location.search);

  const LTSWithSelection = {
    ...state,
    ...data,
    countries: countries.data,
    query: search.search,
    categorySelected: search.category,
    indicatorSelected: search.indicator,
    categories: data.categories,
    emissions: state.emissions,
    search
  };

  return {
    loading,
    query: LTSWithSelection.query,
    paths: getPathsWithStyles(LTSWithSelection),
    isoCountries: getISOCountries(LTSWithSelection),
    selectedIndicator: getMapIndicator(LTSWithSelection),
    emissionsCardData: getEmissionsCardData(LTSWithSelection),
    tooltipCountryValues: getTooltipCountryValues(LTSWithSelection),
    legendData: getLegend(LTSWithSelection),
    summaryCardData: getSummaryCardData(LTSWithSelection),
    downloadLink: getLinkToDataExplorer(LTSWithSelection),
    categories: getCategories(LTSWithSelection),
    indicators: getCategoryIndicators(LTSWithSelection),
    selectedCategory: getSelectedCategory(LTSWithSelection),
    checked: getIsShowEUCountriesChecked(LTSWithSelection),
    donutActiveIndex: getDonutActiveIndex(LTSWithSelection),
    pngSelectionSubtitle: getPngSelectionSubtitle(LTSWithSelection),
    locations: getLocations(LTSWithSelection),
    selectedLocations: getSelectedLocations(LTSWithSelection),
    metadata: getMetadata(LTSWithSelection)
  };
};

const pngDownloadId = 'lts-explore-map';

class LTSExploreMapContainer extends PureComponent {
  constructor(props) {
    super(props);
    this.state = {
      country: null,
      tooltipValues: {}
    };
  }

  componentWillMount() {
    // Note: This fetch is not filtered by category like the NDC as the data is not so big
    // If it starts getting big copy the logic in ndcs-explore-map.js with the lts emissions indicator
    this.props.fetchLTS();
  }

  handleOnChangeChecked = query => {
    this.updateUrlParams([{ name: 'showEUCountries', value: query }]);
  };

  handleSearchChange = query => {
    this.updateUrlParams([{ name: 'search', value: query }]);
  };

  handleCountryClick = (geography, countryData) => {
    const { isoCountries } = this.props;
    const { id: iso, name } = countryData || {};
    const countryIso =
      iso || (geography && geography.properties && geography.properties.id);
    if (countryIso && isCountryIncluded(isoCountries, countryIso)) {
      navigateFromChart(this.props.history, `/lts/country/${countryIso}`);
      handleAnalytics(
        'LTS Explore Map',
        'Use map to find country',
        name || geography.properties.name
      );
    }
  };

  handleCountryEnter = geography => {
    const {
      tooltipCountryValues,
      legendData,
      selectActiveDonutIndex,
      emissionsCardData
    } = this.props;
    const iso = geography.properties && geography.properties.id;

    if (IGNORED_COUNTRIES_ISOS.includes(iso)) {
      // We won't show Taiwan and Western Sahara as an independent country
      this.setState({ tooltipValues: null, country: null });
    } else {
      const tooltipValue = tooltipCountryValues && tooltipCountryValues[iso];
      if (tooltipValue && tooltipValue.labelId) {
        const hoveredlegendData = legendData.find(
          l => parseInt(l.id, 10) === tooltipValue.labelId
        );
        if (hoveredlegendData) {
          selectActiveDonutIndex(
            getHoverIndex(emissionsCardData, hoveredlegendData)
          );
        }
      } else if (legendData) {
        // This is the last legend item aggregating all the no data geographies
        selectActiveDonutIndex(
          getHoverIndex(emissionsCardData, legendData[legendData.length - 1])
        );
      }

      const tooltipValues = {
        value: (tooltipValue && tooltipValue.value) || 'No Document Submitted',
        countryName: geography.properties && geography.properties.name
      };

      this.setState({ tooltipValues, country: geography.properties });
    }
  };

  handleLocationsChange = filters => {
    const filtersArray = castArray(filters);
    const values = filtersArray.map(v => v.value);
    const value =
      values.length > 1 && values.includes('WORLD')
        ? values.filter(v => v !== 'WORLD').join(',')
        : values.join(',');
    this.updateUrlParams([
      {
        name: 'locations',
        value
      }
    ]);
  };

  handleSearchChange = query => {
    this.updateUrlParams([{ name: 'search', value: query }]);
  };

  handleCategoryChange = category => {
    this.updateUrlParams([
      {
        name: 'category',
        value: category.value
      },
      {
        name: 'indicator',
        value: undefined
      }
    ]);
    handleAnalytics('LTS Explore Map', 'Change category', category.label);
  };

  handleIndicatorChange = indicator => {
    this.updateUrlParams([{ name: 'indicator', value: indicator.value }]);
    handleAnalytics('LTS Explore Map', 'Change indicator', indicator.label);
  };

  handleInfoClick = () => {
    this.props.setModalMetadata({
      customTitle: 'LTS Explore',
      category: 'LTS Explore Map',
      slugs: ['ndc_lts'],
      open: true
    });
  };

  updateUrlParams(param) {
    const { history, location } = this.props;
    history.replace(getLocationParamUpdated(location, param));
  }

  handlePngDownloadModal = () => {
    const { setModalPngDownload } = this.props;
    setModalPngDownload({ open: pngDownloadId });
  };

  render() {
    const { query } = this.props;
    const noContentMsg = query
      ? 'No results found'
      : 'There is no data for this indicator';
    return createElement(Component, {
      ...this.props,
      pngDownloadId,
      handleCountryClick: this.handleCountryClick,
      handleCountryEnter: this.handleCountryEnter,
      handleInfoClick: this.handleInfoClick,
      noContentMsg,
      handleSearchChange: this.handleSearchChange,
      handleCategoryChange: this.handleCategoryChange,
      handleIndicatorChange: this.handleIndicatorChange,
      handleOnChangeChecked: this.handleOnChangeChecked,
      handlePngDownloadModal: this.handlePngDownloadModal,
      handleLocationsChange: this.handleLocationsChange,
      checked: this.props.checked,
      indicator: this.props.indicator,
      countryData: this.state.country,
      summaryData: this.props.summaryData,
      tooltipValues: this.state.tooltipValues
    });
  }
}

LTSExploreMapContainer.propTypes = {
  history: PropTypes.object.isRequired,
  location: PropTypes.object.isRequired,
  isoCountries: PropTypes.array.isRequired,
  emissionsCardData: PropTypes.object.isRequired,
  setModalMetadata: PropTypes.func.isRequired,
  fetchLTS: PropTypes.func.isRequired,
  query: PropTypes.string,
  summaryData: PropTypes.array,
  indicator: PropTypes.object,
  tooltipCountryValues: PropTypes.object,
  selectActiveDonutIndex: PropTypes.func.isRequired,
  setModalPngDownload: PropTypes.func.isRequired,
  legendData: PropTypes.array,
  checked: PropTypes.bool
};

export default withRouter(
  connect(mapStateToProps, actions)(LTSExploreMapContainer)
);
