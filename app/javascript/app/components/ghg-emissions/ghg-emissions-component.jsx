import React, { useState, useEffect, useRef } from 'react';
import PropTypes from 'prop-types';
import startCase from 'lodash/startCase';
import isArray from 'lodash/isArray';
import { isPageContained } from 'utils/navigation';
import cx from 'classnames';
import {
  GHG_TABLE_HEADER,
  GHG_CALCULATION_OPTIONS,
  CHART_TYPES
} from 'data/constants';
import {
  Chart,
  Multiselect,
  MultiLevelDropdown,
  Dropdown,
  TooltipChart
} from 'cw-components';
import LegendChart from 'components/charts/legend-chart';
import EmissionsMetaProvider from 'providers/ghg-emissions-meta-provider';
import EmissionsProvider from 'providers/emissions-provider';
import RegionsProvider from 'providers/regions-provider';
import CountriesProvider from 'providers/countries-provider';
import WorldBankDataProvider from 'providers/wb-country-data-provider';
import ButtonGroup from 'components/button-group';
import ShareButton from 'components/button/share-button';
import Table from 'components/table';
import GhgMultiselectDropdown from 'components/ghg-multiselect-dropdown';
import ghgTableTheme from 'styles/themes/table/ghg-table-theme.scss';
import ModalPngDownload from 'components/modal-png-download';
import ModalDownload from 'components/modal-download';
import { TabletPortraitOnly, TabletLandscape } from 'components/responsive';
import { toPlural } from 'utils/ghg-emissions';
import { format, precisionPrefix, formatPrefix } from 'd3-format';
import ModalShare from 'components/modal-share';
import ModalMetadata from 'components/modal-metadata';
import lineIcon from 'assets/icons/line_chart.svg';
import areaIcon from 'assets/icons/area_chart.svg';
import percentageIcon from 'assets/icons/icon-percentage-chart.svg';
import dropdownTheme from 'styles/themes/dropdown/react-selectize.scss';
import multiSelectTheme from 'styles/themes/dropdown/multiselect-dropdown.scss';
import multiLevelDropdownTheme from 'styles/themes/dropdown/multi-level-dropdown.scss';
import legendChartTheme from 'styles/themes/chart/legend-chart.scss';
import { SEO_PAGES } from 'data/seo';
import SEOTags from 'components/seo-tags';
import DataZoom from 'components/data-zoom';
import EmbedFrame from 'components/embed-frame';
import { getEmbedConfig, getEmbedSubtitle } from 'utils/embed';

import styles from './ghg-emissions-styles.scss';

const icons = {
  'Line chart': lineIcon,
  'Stacked area Chart': areaIcon,
  '100% stacked area chart': percentageIcon
};

const sectorGroups = [
  {
    groupId: 'totals',
    title: 'Total Emission'
  },
  {
    groupId: 'sectors',
    title: 'Sector & Sub-Sector'
  }
];

const getValues = value => (value && (isArray(value) ? value : [value])) || [];

// Streamlined embed: the chart takes the height the host page gives the
// iframe, less the room the title, legend and footer need.
const EMBED_CHART_MIN_HEIGHT = 200;
// Some host pages give the iframe most of the window (80vh, 100vh): the chart
// grows with it so no empty band is left under the logo.
const EMBED_CHART_MAX_HEIGHT = 720;
const EMBED_CHART_DEFAULT_HEIGHT = 400;
const EMBED_FOOTER_HEIGHT = 42;

function GhgEmissions(props) {
  const {
    fieldToBreakBy,
    tableData,
    titleLinks,
    selected: selectedOptions,
    options,
    handleChange,
    config,
    data,
    setYears,
    domain,
    filtersConflicts,
    hideRemoveOptions,
    legendOptions,
    legendSelected,
    loading,
    providerFilters,
    isSubnationalSource,
    dataZoomData,
    handlePngDownloadModal,
    handleDownloadModalOpen,
    handleInfoClick,
    setColumnWidth,
    downloadLink,
    dataZoomYears,
    dataZoomPosition,
    setDataZoomPosition,
    dynamicSEOTitlePart,
    pngSelectionSubtitle,
    pngDownloadId
  } = props;

  const embedConfig = getEmbedConfig();
  const isStreamlined = embedConfig.isStreamlined;
  const fitsIframe =
    isStreamlined && !embedConfig.showFilters && !embedConfig.showTable;
  const embedChartRef = useRef(null);
  const [embedChartHeight, setEmbedChartHeight] = useState(
    EMBED_CHART_DEFAULT_HEIGHT
  );
  const [viewport, setViewport] = useState(
    `${window.innerWidth}x${window.innerHeight}`
  );
  useEffect(() => {
    if (!fitsIframe) return undefined;
    const onResize = () =>
      setViewport(`${window.innerWidth}x${window.innerHeight}`);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [fitsIframe]);
  useEffect(() => {
    const el = embedChartRef.current;
    if (!fitsIframe || !el) return;
    // what sits above the chart, plus the legend under it, plus the footer
    const above = el.getBoundingClientRect().top + window.pageYOffset;
    const legend = el.offsetHeight - embedChartHeight;
    const available = window.innerHeight - above - legend - EMBED_FOOTER_HEIGHT;
    const next = Math.round(
      Math.max(
        EMBED_CHART_MIN_HEIGHT,
        Math.min(EMBED_CHART_MAX_HEIGHT, available)
      )
    );
    if (Math.abs(next - embedChartHeight) > 1) setEmbedChartHeight(next);
  });
  // Without the filters the reader cannot put a removed series back, so the
  // legend only names what the chart shows.
  const lockedLegend = isStreamlined && !embedConfig.showFilters;

  const regionGroups = [
    {
      groupId: 'regions',
      title: isSubnationalSource ? 'Country' : 'Regions'
    },
    {
      groupId: 'countries',
      title: isSubnationalSource ? 'Subnational' : 'Countries'
    }
  ];

  const buttonGroupGHGemissions = [
    {
      type: 'info',
      onClick: handleInfoClick
    },
    {
      type: 'downloadCombo',
      options: [
        {
          label: 'Download current data (CSV)',
          action: handleDownloadModalOpen
        },
        {
          label: 'Save as image (PNG)',
          action: handlePngDownloadModal
        },
        {
          label: 'Go to data explorer',
          link: downloadLink,
          target: '_self'
        }
      ],
      reverseDropdown: false
    },
    {
      type: 'addToUser'
    }
  ];

  const renderDropdown = (label, field, dropdownIcons, extraProps) => {
    const value = selectedOptions && selectedOptions[`${field}Selected`];
    const iconsProp = dropdownIcons ? { icons: dropdownIcons } : {};
    return (
      <Dropdown
        key={field}
        label={label || startCase(field)}
        placeholder={`Filter by ${startCase(field)}`}
        options={options[field] || []}
        onValueChange={selected => handleChange(field, selected)}
        value={value || null}
        hideResetButton
        theme={dropdownTheme}
        {...iconsProp}
        {...extraProps}
      />
    );
  };

  const handleLegendChange = v => {
    // If there is only one region selected return the contracted region + new selected item
    if (
      toPlural(fieldToBreakBy) === 'regions' &&
      selectedOptions.regionsSelected &&
      selectedOptions.regionsSelected.length === 1
    ) {
      handleChange(
        'regions',
        selectedOptions.regionsSelected.concat(v[v.length - 1])
      );
    } else {
      handleChange(toPlural(fieldToBreakBy), v);
    }
  };

  const renderPngChart = () => {
    const { chartTypeSelected } = selectedOptions;
    return (
      <div className={styles.pngChart}>
        <Chart
          type={chartTypeSelected && chartTypeSelected.value}
          theme={legendChartTheme}
          config={config}
          data={data}
          domain={domain}
          height={250}
          loading={loading}
          lineType="linear"
          showUnit
        />
      </div>
    );
  };

  const renderPngLegend = () => (
    <LegendChart
      theme={styles}
      config={config}
      dataOptions={legendOptions}
      dataSelected={legendOptions}
      hideRemoveOptions
    />
  );

  const renderChart = () => {
    const { chartTypeSelected } = selectedOptions;
    if (!loading && !providerFilters) {
      return (
        <div className={styles.messageContainer}>
          <div>
            <p>Please select an option for each of the filters</p>
          </div>
        </div>
      );
    }

    const hasFilterConflicts =
      !loading && !!(filtersConflicts && filtersConflicts.conflicts.length);
    if (hasFilterConflicts) {
      return (
        <div className={styles.messageContainer}>
          <div>
            <p>We are not able to display current selection because:</p>
            <ul>
              {filtersConflicts.conflicts.map(conflict => (
                <li key={conflict}>{conflict}</li>
              ))}
            </ul>
            <p>{filtersConflicts.solutionText}</p>
          </div>
        </div>
      );
    }

    const tableDataReady = !loading && tableData && tableData.length;
    const isPercentageUnit =
      !loading &&
      (selectedOptions.calculationSelected.value ===
        GHG_CALCULATION_OPTIONS.PERCENTAGE_CHANGE.value ||
        selectedOptions.chartTypeSelected.value === CHART_TYPES.percentage);

    const percentageChangeCustomLabelFormat = value => {
      if (value === undefined) {
        return 'n/a';
      }
      return value ? `${format('.2r')(value)}%` : '0%';
    };

    // more about precision prefix: https://github.com/d3/d3-format#precisionPrefix
    const billionsFormat = formatPrefix(
      `.${precisionPrefix(1e7, 1.3e9)}`,
      1.3e9
    ); // format billions with two fixed decimals
    const millionsFormat = formatPrefix(
      `.${precisionPrefix(1e4, 1.3e6)}`,
      1.3e6
    ); // format millions with two fixed decimals
    const thousandsFormat = formatPrefix(
      `.${precisionPrefix(1e1, 1.3e3)}`,
      1.3e3
    ); // format thousands with two fixed decimals

    const customLabelFormat = value => {
      if (value > 1000000000 || value < -1000000000) {
        return billionsFormat(value);
      } else if (value > 1000000 || value < -1000000) {
        return millionsFormat(value);
      } else if (value > 1000 || value < -1000) {
        return thousandsFormat(value);
      }
      return format('.2f')(value);
    };
    return (
      <span data-tour="ghg-02">
        <Chart
          className={styles.chartWrapper}
          type={chartTypeSelected && chartTypeSelected.value}
          theme={legendChartTheme}
          config={config}
          data={data}
          domain={domain}
          dataOptions={lockedLegend ? legendSelected || [] : legendOptions}
          dataSelected={legendSelected || []}
          height={isStreamlined ? embedChartHeight : 500}
          loading={loading}
          lineType="linear"
          showUnit
          onLegendChange={handleLegendChange}
          hideRemoveOptions={lockedLegend || hideRemoveOptions}
          getCustomYLabelFormat={
            isPercentageUnit ? percentageChangeCustomLabelFormat : undefined
          }
          customTooltip={
            <TooltipChart
              getCustomYLabelFormat={
                isPercentageUnit
                  ? percentageChangeCustomLabelFormat
                  : customLabelFormat
              }
            />
          }
          dataZoomComponent={
            !loading &&
            !lockedLegend && (
              <span data-tour="ghg-03">
                <DataZoom
                  data={dataZoomData}
                  position={dataZoomPosition}
                  years={dataZoomYears}
                  setPosition={setDataZoomPosition}
                  onYearChange={(min, max) => setYears({ min, max })}
                />
              </span>
            )
          }
        />
        {tableDataReady && embedConfig.showTable && (
          <span data-tour="ghg-04">
            <Table
              data={tableData}
              horizontalScroll
              firstColumnHeaders={[GHG_TABLE_HEADER[fieldToBreakBy], 'unit']}
              flexGrow={0}
              headerHeight={30}
              parseHtml
              setColumnWidth={setColumnWidth}
              emptyValueLabel="N/A"
              splittedColumns
              titleLinks={titleLinks}
              theme={ghgTableTheme}
              hiddenColumns={['iso']}
            />
          </span>
        )}
      </span>
    );
  };

  const renderButtonGroup = () => (
    <ButtonGroup
      className={styles.buttonGroup}
      buttonsConfig={buttonGroupGHGemissions}
      dataTour="ghg-06"
    />
  );

  const renderProviders = () => (
    <React.Fragment>
      <WorldBankDataProvider />
      {!isSubnationalSource && <RegionsProvider includeGHGSources />}
      {isSubnationalSource && <CountriesProvider isSubnationalSource />}
      <EmissionsMetaProvider />
      {providerFilters && <EmissionsProvider filters={providerFilters} />}
    </React.Fragment>
  );

  const renderFilters = className => (
    <div
      className={cx(styles.col4, styles.newGHG, className)}
      data-tour="ghg-01"
    >
      {renderDropdown('Data Source', 'sources')}
      <GhgMultiselectDropdown
        label={'Location'}
        groups={regionGroups}
        options={options.regions || []}
        values={getValues(selectedOptions.regionsSelected)}
        onSelectionChange={selected => handleChange('regions', selected)}
      />
      <MultiLevelDropdown
        label="Sectors/Subsectors"
        optGroups={sectorGroups}
        options={options.sectors}
        values={selectedOptions.sectorsSelected || []}
        onChange={selected => handleChange('sectors', selected)}
        clearable
        multiselect
        theme={multiLevelDropdownTheme}
      />
      <Multiselect
        label={'Gases'}
        options={options.gases}
        values={getValues(selectedOptions.gasesSelected)}
        onValueChange={selected => handleChange('gases', selected)}
        theme={multiSelectTheme}
      />
      {renderDropdown('Calculations', 'calculation')}
      {renderDropdown('Show data by', 'breakBy')}
      {renderDropdown(null, 'chartType', icons, {
        variant: 'icons-labels',
        customTheme: 'icons-dropdown'
      })}
    </div>
  );

  const renderModals = withShare => (
    <React.Fragment>
      <ModalPngDownload
        id={pngDownloadId}
        title="Historical GHG emissions"
        selectionSubtitle={pngSelectionSubtitle}
      >
        {renderPngChart()}
        {renderPngLegend()}
      </ModalPngDownload>
      {withShare && <ModalShare analyticsName={'GHG Emissions'} />}
      <ModalMetadata />
      <ModalDownload />
    </React.Fragment>
  );

  if (isStreamlined) {
    const { regionsSelected, sectorsSelected, gasesSelected } =
      selectedOptions || {};
    const labels = selection => getValues(selection).map(o => o && o.label);
    const subject = [sectorsSelected, gasesSelected]
      .map(selection => labels(selection).filter(Boolean))
      .filter(names => names.length && names.length <= 2)
      .map(names => names.join(' and '))
      .join(', ');
    return (
      <EmbedFrame
        title="Historical GHG Emissions"
        subtitle={getEmbedSubtitle(
          subject || 'Emissions',
          labels(regionsSelected)
        )}
        analyticsName="GHG Emissions"
        onInfoClick={handleInfoClick}
        onDownloadClick={handlePngDownloadModal}
      >
        <SEOTags
          page={SEO_PAGES.ghg}
          href={location.href}
          dynamicTitlePart={dynamicSEOTitlePart}
        />
        {renderProviders()}
        {embedConfig.showFilters && renderFilters(styles.embedFilters)}
        <div
          ref={embedChartRef}
          className={cx(styles.embedChart, {
            [styles.embedLockedLegend]: lockedLegend
          })}
          data-viewport={viewport}
        >
          {renderChart()}
        </div>
        {renderModals(false)}
      </EmbedFrame>
    );
  }

  return (
    <div>
      <SEOTags
        page={SEO_PAGES.ghg}
        href={location.href}
        dynamicTitlePart={dynamicSEOTitlePart}
      />
      <div
        className={cx(styles.titleContainer, {
          [styles.containedButtonGroup]: isPageContained
        })}
      >
        {!isPageContained && (
          <h2 className={styles.title}>Global Historical Emissions</h2>
        )}
        <TabletLandscape>
          <div className={styles.buttonGroupContainer}>
            {renderButtonGroup()}
          </div>
          <ShareButton
            className={styles.shareButton}
            sharePath={'/ghg-emissions'}
          />
        </TabletLandscape>
      </div>
      {renderProviders()}
      {renderFilters()}
      {renderChart()}
      <TabletPortraitOnly>
        <div className={styles.actionsContainer}>
          <div className={styles.buttonGroupContainer}>
            {renderButtonGroup()}
          </div>
          <ShareButton
            className={styles.shareButton}
            sharePath={'/ghg-emissions'}
          />
        </div>
      </TabletPortraitOnly>
      {renderModals(true)}
    </div>
  );
}

GhgEmissions.propTypes = {
  data: PropTypes.array,
  tableData: PropTypes.array,
  dataZoomData: PropTypes.array,
  titleLinks: PropTypes.array,
  domain: PropTypes.object,
  config: PropTypes.object,
  options: PropTypes.object,
  selected: PropTypes.object,
  filtersConflicts: PropTypes.object,
  fieldToBreakBy: PropTypes.string,
  legendOptions: PropTypes.array,
  legendSelected: PropTypes.array,
  handleChange: PropTypes.func.isRequired,
  handleInfoClick: PropTypes.func.isRequired,
  handleDownloadModalOpen: PropTypes.func.isRequired,
  handlePngDownloadModal: PropTypes.func.isRequired,
  setYears: PropTypes.func.isRequired,
  setColumnWidth: PropTypes.func.isRequired,
  providerFilters: PropTypes.object,
  loading: PropTypes.bool,
  isSubnationalSource: PropTypes.bool,
  downloadLink: PropTypes.string,
  hideRemoveOptions: PropTypes.bool,
  dataZoomPosition: PropTypes.object,
  dataZoomYears: PropTypes.object,
  dynamicSEOTitlePart: PropTypes.string,
  pngSelectionSubtitle: PropTypes.string,
  pngDownloadId: PropTypes.string.isRequired,
  setDataZoomPosition: PropTypes.func.isRequired
};

export default GhgEmissions;
