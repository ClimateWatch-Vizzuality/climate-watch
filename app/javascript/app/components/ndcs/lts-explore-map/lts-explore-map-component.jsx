/* eslint-disable react/no-danger */
import React, { useRef, useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import { TabletLandscape } from 'components/responsive';
import Map from 'components/map';
import ButtonGroup from 'components/button-group';
import Loading from 'components/loading';
import ModalMetadata from 'components/modal-metadata';
import ModalPngDownload from 'components/modal-png-download';
import AbbrReplace from 'components/abbr-replace';
import Dropdown from 'components/dropdown';
import { PieChart, CheckInput } from 'cw-components';
import CustomTooltip from 'components/ndcs/shared/donut-tooltip';
import HandIconInfo from 'components/ndcs/shared/hand-icon-info';
import CustomInnerHoverLabel from 'components/ndcs/shared/donut-custom-label';
import LegendItem from 'components/ndcs/shared/legend-item';
import ShareButton from 'components/button/share-button';
import GhgMultiselectDropdown from 'components/ghg-multiselect-dropdown';
import ExploreMapTooltip from 'components/ndcs/shared/explore-map-tooltip';
import ModalShare from 'components/modal-share';
import Sticky from 'react-stickynode';
import cx from 'classnames';
import { getHoverIndex } from 'components/ndcs/shared/utils';
import { SEO_PAGES } from 'data/seo';
import SEOTags from 'components/seo-tags';
import MetadataProvider from 'providers/metadata-provider';
import ExploreMapEmbed from 'components/ndcs/shared/explore-map-embed';
import PngSide from 'components/ndcs/shared/explore-map-embed/png-side';
import { getEmbedConfig, getEmbedSubtitle } from 'utils/embed';

import layout from 'styles/layout.scss';
import newMapTheme from 'styles/themes/map/map-new-zoom-controls.scss';
import blueCheckboxTheme from 'styles/themes/checkbox/blue-checkbox.scss';
import styles from './lts-explore-map-styles.scss';

const FEATURE_SHOW_LTS_SUMMARY =
  process.env.FEATURE_SHOW_LTS_SUMMARY === 'true';

const renderButtonGroup = (
  clickHandler,
  downloadLink,
  handlePngDownloadModal,
  stickyStatus = false
) => (
  <div
    className={cx(styles.buttonGroupContainer, {
      [styles.padded]: stickyStatus !== Sticky.STATUS_ORIGINAL
    })}
  >
    <span data-tour="lts-explore-05">
      <ButtonGroup
        className={styles.buttonGroup}
        buttonsConfig={[
          {
            type: 'info',
            onClick: clickHandler
          },
          {
            type: 'downloadCombo',
            options: [
              {
                label: 'Save as image (PNG)',
                action: handlePngDownloadModal
              },
              {
                label: 'Go to data explorer',
                link: downloadLink,
                target: '_self'
              }
            ]
          },
          {
            type: 'addToUser'
          }
        ]}
      />
      <ShareButton className={styles.shareButton} />
    </span>
    <ModalShare analyticsName="LTS Explore" />
  </div>
);

const renderSummary = summaryData => (
  <div className={styles.summaryCardContainer}>
    <div className={styles.summaryCard}>
      <div className={styles.summaryCardValue}>
        <div>{summaryData.value}</div>
      </div>
      <div className={styles.summaryCardDescription}>
        <AbbrReplace>{summaryData.description}</AbbrReplace>
      </div>
    </div>
  </div>
);

const renderLegend = (legendData, emissionsCardData, isPNG) => (
  <div className={styles.legendCardContainer}>
    <div className={styles.legendContainer}>
      {legendData &&
        legendData.map(l => (
          <LegendItem
            key={l.name}
            hoverIndex={
              emissionsCardData &&
              emissionsCardData.data &&
              getHoverIndex(emissionsCardData, l)
            }
            name={l.name}
            number={l.countriesNumber}
            value={l.value}
            color={l.color}
            disableAttr={isPNG}
          />
        ))}
    </div>
  </div>
);

const LOCATION_GROUPS = [
  {
    groupId: 'regions',
    title: 'Regions'
  },
  {
    groupId: 'countries',
    title: 'Parties'
  }
];

function LTSExploreMap(props) {
  const {
    loading,
    paths,
    downloadLink,
    countryData,
    emissionsCardData,
    summaryCardData,
    legendData,
    handleInfoClick,
    handleCountryClick,
    handleCountryEnter,
    categories,
    indicators,
    selectedIndicator,
    handleCategoryChange,
    locations,
    handleLocationsChange,
    selectedLocations,
    selectedCategory,
    handleIndicatorChange,
    handleOnChangeChecked,
    checked,
    tooltipValues,
    donutActiveIndex,
    handlePngDownloadModal,
    pngSelectionSubtitle,
    selectActiveDonutIndex,
    pngDownloadId,
    metadata
  } = props;
  useEffect(() => {
    selectActiveDonutIndex(0);
  }, [selectActiveDonutIndex]);
  const tooltipParentRef = useRef(null);
  const pieChartRef = useRef(null);
  const [stickyStatus, setStickyStatus] = useState(Sticky.STATUS_ORIGINAL);
  const isRegional =
    selectedLocations &&
    selectedLocations.length &&
    selectedLocations[0].value !== 'WORLD';
  const renderDonutChart = () => (
    <div className={styles.donutContainer} ref={pieChartRef}>
      <PieChart
        customActiveIndex={donutActiveIndex}
        onHover={(_, index) => selectActiveDonutIndex(index)}
        data={emissionsCardData.data}
        width={200}
        config={emissionsCardData.config}
        customTooltip={
          <CustomTooltip
            reference={tooltipParentRef.current}
            chartReference={pieChartRef.current}
            data={emissionsCardData.data}
            itemName={'Parties'}
            isRegional={isRegional}
          />
        }
        customInnerHoverLabel={p => (
          <CustomInnerHoverLabel {...p} isRegional={isRegional} />
        )}
        theme={{ pieChart: styles.pieChart }}
      />
    </div>
  );

  const renderFilters = () => (
    <React.Fragment>
      <Dropdown
        label="Category"
        paceholder="Select a category"
        options={categories}
        onValueChange={handleCategoryChange}
        value={selectedCategory}
        hideResetButton
        plain
        showTooltip={selectedCategory && selectedCategory.label.length > 14}
      />
      <Dropdown
        label="Indicator"
        options={indicators}
        onValueChange={handleIndicatorChange}
        value={selectedIndicator}
        hideResetButton
        plain
        showTooltip={selectedIndicator && selectedIndicator.label.length > 14}
      />
      <GhgMultiselectDropdown
        label={'Location'}
        groups={LOCATION_GROUPS}
        options={locations || []}
        values={selectedLocations || []}
        onSelectionChange={handleLocationsChange}
      />
    </React.Fragment>
  );

  // eslint-disable-next-line react/prop-types
  const renderMap = ({ isTablet, png, embed }) => {
    const customCenter = isTablet ? [22, 20] : [10, 20];
    return (
      <Map
        paths={paths}
        tooltipId={TOOLTIP_ID}
        onCountryClick={handleCountryClick}
        onCountryEnter={handleCountryEnter}
        onCountryFocus={handleCountryEnter}
        zoomEnable={!png && !embed}
        dragEnable={!embed}
        customCenter={customCenter}
        theme={newMapTheme}
        className={cx(styles.map, { [styles.embedMap]: embed })}
      />
    );
  };

  const TOOLTIP_ID = 'lts-map-tooltip';

  const renderEUCheckbox = () => (
    <CheckInput
      theme={blueCheckboxTheme}
      label="Visualize individual submissions of EU Members on the map"
      checked={checked}
      onChange={() => handleOnChangeChecked(!checked)}
    />
  );

  const renderModals = () => (
    <React.Fragment>
      <ModalMetadata />
      <ModalPngDownload
        id={pngDownloadId}
        title="LTS Explorer"
        selectionSubtitle={pngSelectionSubtitle}
      >
        {renderMap({ isTablet: true, png: true })}
        {getEmbedConfig().isStreamlined ? (
          <PngSide
            legend={
              legendData && renderLegend(legendData, emissionsCardData, true)
            }
            emissionsCardData={emissionsCardData}
            theme={{ pieChart: styles.pieChart }}
          />
        ) : (
          legendData && renderLegend(legendData, emissionsCardData, true)
        )}
      </ModalPngDownload>
    </React.Fragment>
  );

  if (getEmbedConfig().isStreamlined) {
    return (
      <ExploreMapEmbed
        title="LTS Commitments"
        subtitle={getEmbedSubtitle(
          selectedIndicator && selectedIndicator.label,
          (selectedLocations || []).map(l => l.label)
        )}
        analyticsName="LTS Explore"
        onInfoClick={handleInfoClick}
        onDownloadClick={handlePngDownloadModal}
        loading={loading}
        filters={<div className={styles.embedFilters}>{renderFilters()}</div>}
        map={
          <div ref={tooltipParentRef}>
            {renderMap({ isTablet: true, embed: true })}
            {countryData && (
              <ExploreMapTooltip
                id={TOOLTIP_ID}
                isTablet
                countryData={countryData}
                handleCountryClick={handleCountryClick}
                tooltipValues={tooltipValues}
              />
            )}
          </div>
        }
        mapOptions={renderEUCheckbox()}
        legend={legendData && renderLegend(legendData, emissionsCardData)}
        donut={emissionsCardData && renderDonutChart(emissionsCardData)}
      >
        {renderModals()}
        <MetadataProvider source="ndc_lts" />
      </ExploreMapEmbed>
    );
  }

  return (
    <div>
      <SEOTags
        dynamicTitlePart={selectedIndicator && selectedIndicator.label}
        page={SEO_PAGES.ltsExplore}
        href={location.href}
      />
      <TabletLandscape>
        {isTablet => (
          <div className={styles.wrapper}>
            <Sticky
              activeClass="sticky -explore"
              top="#navBarMobile"
              onStateChange={sticky => setStickyStatus(sticky.status)}
            >
              <div className={layout.content}>
                <div className="grid-column-item">
                  <div className={styles.filtersLayout}>
                    <div
                      className={cx(styles.filtersGroup, {
                        [styles.sticky]: stickyStatus === Sticky.STATUS_FIXED
                      })}
                      data-tour="lts-explore-01"
                    >
                      {renderFilters()}
                    </div>
                    {isTablet &&
                      renderButtonGroup(
                        handleInfoClick,
                        downloadLink,
                        handlePngDownloadModal,
                        stickyStatus
                      )}
                  </div>
                </div>
              </div>
            </Sticky>
            <div className={styles.containerUpperWrapper}>
              <div className={layout.content}>
                <div className="grid-column-item">
                  <div
                    className={styles.containerUpper}
                    data-tour="lts-explore-02"
                  >
                    <div
                      className={styles.containerCharts}
                      ref={tooltipParentRef}
                    >
                      {!loading && (
                        <React.Fragment>
                          {(isRegional || FEATURE_SHOW_LTS_SUMMARY) &&
                            summaryCardData &&
                            renderSummary(summaryCardData)}
                          {emissionsCardData &&
                            renderDonutChart(emissionsCardData)}
                          {legendData &&
                            renderLegend(legendData, emissionsCardData)}
                        </React.Fragment>
                      )}
                    </div>
                    <div className={styles.containerMap}>
                      {loading && <Loading light className={styles.loader} />}
                      <HandIconInfo className={styles.mapInfo}>
                        Click on a country to see an in-depth analysis of its
                        long-term strategy.
                        {metadata && (
                          <span className={styles.lastUpdated}>
                            {' '}
                            {metadata?.frequency_of_updates}
                          </span>
                        )}
                      </HandIconInfo>
                      <span data-tour="lts-explore-03">
                        {renderMap({ isTablet })}
                      </span>
                      {renderEUCheckbox()}
                      {countryData && (
                        <ExploreMapTooltip
                          id={TOOLTIP_ID}
                          isTablet={isTablet}
                          countryData={countryData}
                          handleCountryClick={handleCountryClick}
                          tooltipValues={tooltipValues}
                        />
                      )}
                      {!isTablet &&
                        renderButtonGroup(
                          handleInfoClick,
                          downloadLink,
                          handlePngDownloadModal
                        )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
            {renderModals()}
          </div>
        )}
      </TabletLandscape>
      <MetadataProvider source="ndc_lts" />
    </div>
  );
}

LTSExploreMap.propTypes = {
  loading: PropTypes.bool,
  paths: PropTypes.array.isRequired,
  downloadLink: PropTypes.string,
  countryData: PropTypes.object,
  emissionsCardData: PropTypes.object,
  summaryCardData: PropTypes.object,
  legendData: PropTypes.array,
  handleCountryClick: PropTypes.func.isRequired,
  handleCountryEnter: PropTypes.func.isRequired,
  handleInfoClick: PropTypes.func.isRequired,
  categories: PropTypes.array,
  indicators: PropTypes.array,
  selectedIndicator: PropTypes.object,
  selectedLocations: PropTypes.array,
  handleCategoryChange: PropTypes.func,
  selectedCategory: PropTypes.object,
  locations: PropTypes.array,
  handleLocationsChange: PropTypes.func,
  tooltipValues: PropTypes.object,
  handleOnChangeChecked: PropTypes.func,
  checked: PropTypes.bool,
  handleIndicatorChange: PropTypes.func,
  selectActiveDonutIndex: PropTypes.func.isRequired,
  handlePngDownloadModal: PropTypes.func.isRequired,
  pngSelectionSubtitle: PropTypes.string,
  pngDownloadId: PropTypes.string.isRequired,
  donutActiveIndex: PropTypes.number,
  metadata: PropTypes.object
};

export default LTSExploreMap;
