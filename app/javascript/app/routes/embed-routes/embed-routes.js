import { createElement } from 'react';
import { Redirect } from 'react-router-dom';

import NDCSEnhancementsMap from 'components/ndcs/ndcs-enhancements-map';
import NDCS2025EnhancementsMap from 'components/ndcs/ndcs-enhancements-2025-map';
import NDCS2025EnhancementsGlobalView from 'components/ndcs/ndcs-enhancements-2025-country-breakdown/global-view';
import NDCS2025EnhancementsCountryBreakdown from 'components/ndcs/ndcs-enhancements-2025-country-breakdown/country-breakdown';
import GhgEmissionsGraph from 'components/ghg-emissions';
import CompareGhgChart from 'components/compare/compare-ghg-chart';
import CountryGhg from 'components/country/country-ghg';
import CountryNdcOverview from 'components/country/legacy-country-ndc-overview';
import CountryLtsOverview from 'components/country/country-lts-overview';
import NDCSDGLinkages from 'components/country/country-ndc-sdg-linkages';
import NdcSdgLinkagesContent from 'components/ndc-sdg/ndc-sdg-linkages-content';
import EmissionPathwaysGraph from 'components/emission-pathways/emission-pathways-graph';
import AgricultureEmissionPathwaysGraph from 'components/sectors-agriculture/drivers-of-emissions/emission-pathways-graph';
import MyVisualisationsGraphComponent from 'components/my-climate-watch/my-visualisations/my-cw-vis-graph';
import AgricultureEmissionPieChart from 'components/sectors-agriculture/drivers-of-emissions/card-pie-chart/card-pie-chart';
import CountriesContext from 'components/sectors-agriculture/countries-context';
import CountriesActions from 'components/sectors-agriculture/countries-actions';
import LTSExploreMap from 'components/ndcs/lts-explore-map';
import NetZeroMap from 'components/ndcs/net-zero-map';
import NDCSExploreMap from 'components/ndcs/ndcs-explore-map';
import NDCOverviewSection from 'components/ndcs/ndcs-overview-section';
import KeyVisualizationsTable from 'components/key-visualizations/key-visualizations-table';

// Routes marked `streamlined` use the redesigned embed (see utils/embed.js):
// title, subtitle and icons on top, no filters unless asked for in the URL.
export default [
  {
    path: '/embed/2020-ndc-tracker',
    component: NDCSEnhancementsMap,
    exact: true,
    streamlined: true
  },
  {
    path: '/embed/ndc-tracker',
    component: NDCS2025EnhancementsMap,
    exact: true,
    streamlined: true
  },
  {
    path: '/embed/ndcs/global-emissions-reductions',
    component: NDCS2025EnhancementsGlobalView,
    exact: true,
    streamlined: true
  },
  {
    path: '/embed/ndcs/country-emissions-reductions',
    component: NDCS2025EnhancementsCountryBreakdown,
    exact: true
  },
  {
    path: '/embed/lts-explore',
    component: LTSExploreMap,
    exact: true,
    streamlined: true
  },
  {
    path: '/embed/net-zero-tracker',
    component: NetZeroMap,
    exact: true,
    streamlined: true
  },
  {
    path: '/embed/ndcs-explore',
    component: NDCSExploreMap,
    exact: true,
    streamlined: true
  },
  {
    // Old address of the NDC explorer map. Pages that still embed it get
    // the current module with the same selection.
    path: '/embed/ndcs',
    exact: true,
    component: ({ location }) =>
      createElement(Redirect, {
        to: { pathname: '/embed/ndcs-explore', search: location.search }
      })
  },
  {
    path: '/embed/ghg-emissions',
    component: GhgEmissionsGraph,
    exact: true,
    streamlined: true
  },
  {
    path: '/embed/compare-ghg-chart',
    component: CompareGhgChart,
    exact: true
  },
  {
    path: '/embed/key-visualizations',
    component: KeyVisualizationsTable,
    exact: true
  },
  {
    path: '/embed/countries/:iso/ghg-emissions',
    component: CountryGhg,
    exact: true
  },
  {
    path: '/embed/countries/:iso/ndc-content-overview', // Remove when FEATURE_COUNTRY_CHANGES is removed
    exact: true,
    component: () => createElement(CountryNdcOverview)
  },
  {
    path: '/embed/countries/:iso/lts-content-overview', // Remove when FEATURE_COUNTRY_CHANGES is removed
    exact: true,
    component: () => createElement(CountryLtsOverview, { isCountryPage: true })
  },
  {
    path: '/embed/countries/:iso/ndc-sdg-linkages',
    component: NDCSDGLinkages,
    exact: true
  },
  {
    path: '/embed/ndcs-sdg',
    component: NdcSdgLinkagesContent,
    exact: true
  },
  {
    path: '/embed/pathways',
    component: EmissionPathwaysGraph,
    exact: true
  },
  {
    path: '/embed/agriculture-emission',
    component: AgricultureEmissionPieChart,
    exact: true
  },
  {
    path: '/embed/agriculture-emission/pathways',
    component: AgricultureEmissionPathwaysGraph,
    exact: true
  },
  {
    path: '/embed/agriculture-emission/understand-countries-contexts',
    component: CountriesContext,
    exact: true
  },
  {
    path: '/embed/agriculture-emission/countries-actions',
    component: CountriesActions,
    exact: true
  },
  {
    path: '/embed/my-visualizations/:id',
    component: MyVisualisationsGraphComponent,
    exact: true
  },
  {
    path: '/embed/ndc-overview/:section',
    component: NDCOverviewSection,
    exact: true
  },
  {
    path: '/',
    component: ({ location }) => {
      let redirectPath = '/';
      if (location.pathname && location.pathname.startsWith('/embed')) {
        redirectPath = decodeURIComponent(location.pathname);
      }
      return createElement(Redirect, { to: redirectPath });
    }
  }
];
