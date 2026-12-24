/* eslint-disable react/no-danger */
import React from 'react';
import PropTypes from 'prop-types';
import cx from 'classnames';
import { TabletLandscape } from 'components/responsive';
import Map from 'components/map';
import MapLegend from 'components/map-legend';
import ButtonGroup from 'components/button-group';
import CountriesDocumentsProvider from 'providers/countries-documents-provider';
import NDCSPreviousComparisonProvider from 'providers/ndcs-previous-comparison-provider';
import MetadataProvider from 'providers/metadata-provider';
import NdcsProvider from 'providers/ndcs-provider';
import AbbrReplace, { replaceStringAbbr } from 'components/abbr-replace';
import { CheckInput } from 'cw-components';
import Loading from 'components/loading';
import ModalMetadata from 'components/modal-metadata';
import ModalPngDownload from 'components/modal-png-download';
import NDCSEnhancementsTooltip from 'components/ndcs/ndcs-enhancements-map/ndcs-enhancements-tooltip';
import blueCheckboxTheme from 'styles/themes/checkbox/blue-checkbox.scss';
import { Link } from 'react-router-dom';
import { ENHANCEMENT_LABEL_SLUGS, INDICATOR_SLUGS } from 'data/constants';
import ExploreMapEmbed from 'components/ndcs/shared/explore-map-embed';
import { getEmbedConfig } from 'utils/embed';
import styles from './ndcs-enhancements-map-styles.scss';

const renderButtonGroup = (
  clickHandler,
  downloadLink,
  handlePngDownloadModal
) => (
  <div className={styles.containerControls}>
    <div>
      <p>
        <em>
          <AbbrReplace>
            Track which countries are submitting their national climate
            commitments. You can compare countries’ submissions side by side{' '}
            <Link
              to="custom-compare/overview"
              title="Compare submissions"
              target="_blank"
            >
              here
            </Link>{' '}
            or by referring to the table below. To request changes or additions,
            please contact &nbsp;
            <a
              href="mailto:Mengpin.Ge@wri.org?subject=NDC Enhancement Tracker Update"
              target="_blank"
              rel="noopener noreferrer"
            >
              Mengpin Ge
            </a>
            .
          </AbbrReplace>
        </em>
      </p>
    </div>
    <div>
      <ButtonGroup
        className={styles.buttonGroup}
        dataTour="ndc-enhancement-tracker-04"
        buttonsConfig={[
          {
            type: 'info',
            onClick: clickHandler
          },
          {
            type: 'share',
            shareUrl: '/embed/2020-ndc-tracker',
            analyticsGraphName: 'Ndcs',
            positionRight: true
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
    </div>
  </div>
);

const renderSummaryItem = (datum, isPNG) => (
  <div
    className={cx({
      [styles.summaryItemContainer]: !isPNG,
      [styles.pngSummaryItemContainer]: isPNG
    })}
  >
    <div className={styles.summaryItemValuesContainer}>
      <div className={styles.summaryItemValues}>
        <div
          style={{
            color: datum.opts.color
          }}
        >
          {datum.opts.prefix}
          {datum.value}
        </div>
      </div>
    </div>
    <div className={styles.summaryItemLabels}>
      <div
        dangerouslySetInnerHTML={{
          __html: isPNG ? datum.opts.label : replaceStringAbbr(datum.opts.label)
        }}
      />
    </div>
  </div>
);

const TOOLTIP_ID = 'ndcs-map-tooltip';

const NDCSEnhancementsMap = ({
  loading,
  indicator,
  paths,
  tooltipValues,
  downloadLink,
  summaryData,
  handleInfoClick,
  handleCountryEnter,
  mapColors,
  handleOnChangeChecked,
  handlePngDownloadModal,
  handleCountryClick,
  checked,
  pngDownloadId,
  metadata
}) => {
  // eslint-disable-next-line react/prop-types
  const renderMap = ({ isTablet, png, embed }) => (
    <Map
      paths={paths}
      tooltipId={TOOLTIP_ID}
      onCountryEnter={handleCountryEnter}
      onCountryFocus={handleCountryEnter}
      onCountryClick={handleCountryClick}
      zoomEnable={!png && !embed}
      dragEnable={!embed}
      customCenter={!isTablet ? [10, -10] : null}
      className={cx(styles.map, { [styles.embedMap]: embed })}
    />
  );
  const renderMapLegend = isPNG => (
    <MapLegend
      className={cx(styles.legend, { [styles.isPNG]: isPNG })}
      title={indicator.legend}
      buckets={indicator.legendBuckets}
      mapColors={mapColors}
    />
  );
  const renderSummaryItems = isPNG => (
    <div
      className={cx({
        [styles.summaryItemsContainer]: !isPNG,
        [styles.pngSummaryItemsContainer]: isPNG
      })}
    >
      {renderSummaryItem(
        summaryData[ENHANCEMENT_LABEL_SLUGS.SUBMITTED_2020].countries,
        isPNG
      )}
      {renderSummaryItem(
        summaryData[ENHANCEMENT_LABEL_SLUGS.ENHANCED_MITIGATION].countries,
        isPNG
      )}
      <div className={styles.summaryHint}>
        Click on the country or see table below to compare with previous NDC
      </div>
    </div>
  );
  const renderModalsAndProviders = () => (
    <React.Fragment>
      <ModalPngDownload id={pngDownloadId} title="NDC enhancements">
        {renderMap({ isTablet: true, png: true })}
        <div className={styles.pngLegendAndSummary}>
          {indicator && renderMapLegend(true)}
          <div className={styles.pngSummary}>
            {!loading && summaryData && renderSummaryItems(true)}
          </div>
        </div>
      </ModalPngDownload>
      <ModalMetadata />
      <NDCSPreviousComparisonProvider />
      <CountriesDocumentsProvider />
      <NdcsProvider
        overrideFilter
        indicatorSlugs={[
          INDICATOR_SLUGS.enhancements,
          INDICATOR_SLUGS.emissions,
          'ndce_compare',
          'ndce_statement',
          'ndce_source',
          'ndce_date'
        ]}
      />
      <MetadataProvider source="2020_ndc" />
    </React.Fragment>
  );

  const embedConfig = getEmbedConfig();
  if (embedConfig.isStreamlined) {
    const summaryKeys = [
      ENHANCEMENT_LABEL_SLUGS.SUBMITTED_2020,
      ENHANCEMENT_LABEL_SLUGS.ENHANCED_MITIGATION
    ];
    return (
      <ExploreMapEmbed
        title="2020 NDC Tracker"
        subtitle="New or updated NDC submissions for World"
        analyticsName="Ndcs"
        onInfoClick={handleInfoClick}
        onDownloadClick={handlePngDownloadModal}
        loading={loading}
        sideFirst
        map={
          <div className={styles.embedContainerMap}>
            {renderMap({ isTablet: true, embed: true })}
            {!loading && tooltipValues && (
              <NDCSEnhancementsTooltip
                id={TOOLTIP_ID}
                tooltipValues={tooltipValues}
              />
            )}
          </div>
        }
        mapOptions={
          embedConfig.showFilters &&
          !loading && (
            <CheckInput
              theme={blueCheckboxTheme}
              label="Show which new NDCs reduce total emissions from previous NDC"
              checked={checked}
              onChange={() => handleOnChangeChecked(!checked)}
            />
          )
        }
        legend={
          indicator && (
            <div className={styles.embedSide}>
              {summaryData && (
                <div className={styles.embedSummary}>
                  {summaryKeys.map(key => {
                    const datum = summaryData[key].countries;
                    return (
                      <div key={key} className={styles.embedSummaryItem}>
                        <span
                          className={styles.embedSummaryValue}
                          style={{ color: datum.opts.color }}
                        >
                          {datum.opts.prefix}
                          {datum.value}
                        </span>
                        <span
                          className={styles.embedSummaryLabel}
                          dangerouslySetInnerHTML={{ __html: datum.opts.label }}
                        />
                      </div>
                    );
                  })}
                </div>
              )}
              {renderMapLegend(true)}
            </div>
          )
        }
      >
        {renderModalsAndProviders()}
      </ExploreMapEmbed>
    );
  }

  return (
    <div className={styles.ndcTracker}>
      <TabletLandscape>
        {isTablet => (
          <div className={styles.wrapper}>
            <div className={styles.filtersLayout}>
              {isTablet &&
                renderButtonGroup(
                  handleInfoClick,
                  downloadLink,
                  handlePngDownloadModal
                )}
            </div>

            <div className={styles.containerUpper}>
              <div className={styles.containerCharts}>
                {!loading && summaryData && (
                  <div className={styles.summary}>{renderSummaryItems()}</div>
                )}
              </div>
              <div className={styles.containerMap}>
                {loading && <Loading light className={styles.loader} />}
                {!isTablet &&
                  renderButtonGroup(
                    handleInfoClick,
                    downloadLink,
                    handlePngDownloadModal
                  )}
                {metadata && (
                  <span className={styles.lastUpdated}>
                    {' '}
                    {metadata?.frequency_of_updates}
                  </span>
                )}
                <span data-tour="ndc-enhancement-tracker-02">
                  {renderMap({ isTablet })}
                </span>
                {!loading && (
                  <div className={styles.checkboxContainer}>
                    <CheckInput
                      theme={blueCheckboxTheme}
                      label="Show which new NDCs reduce total emissions from previous NDC"
                      checked={checked}
                      onChange={() => handleOnChangeChecked(!checked)}
                    />
                  </div>
                )}
                {!loading && tooltipValues && (
                  <NDCSEnhancementsTooltip
                    id={TOOLTIP_ID}
                    tooltipValues={tooltipValues}
                  />
                )}
                {indicator && renderMapLegend()}
              </div>
            </div>
            {renderModalsAndProviders()}
          </div>
        )}
      </TabletLandscape>
    </div>
  );
};

NDCSEnhancementsMap.propTypes = {
  loading: PropTypes.bool,
  indicator: PropTypes.object,
  paths: PropTypes.array.isRequired,
  tooltipValues: PropTypes.object,
  downloadLink: PropTypes.string,
  pngDownloadId: PropTypes.string.isRequired,
  summaryData: PropTypes.object,
  handleCountryEnter: PropTypes.func.isRequired,
  handleInfoClick: PropTypes.func.isRequired,
  handleOnChangeChecked: PropTypes.func.isRequired,
  handlePngDownloadModal: PropTypes.func.isRequired,
  handleCountryClick: PropTypes.func.isRequired,
  checked: PropTypes.bool,
  mapColors: PropTypes.array,
  metadata: PropTypes.object
};

export default NDCSEnhancementsMap;
