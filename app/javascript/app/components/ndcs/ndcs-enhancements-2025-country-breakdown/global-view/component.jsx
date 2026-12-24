import React, { useState, useEffect, useMemo } from 'react';
import PropTypes from 'prop-types';
import { Switch } from 'cw-components';
import { timeFormat } from 'd3-time-format';

import ModalMetadata from 'components/modal-metadata';
import NdcContentGlobalEmissionsProvider from 'providers/ndc-content-global-emissions-provider';
import ButtonGroup from 'components/button-group';
import ModalPngDownload from 'components/modal-png-download';
import { generateLinkToDataExplorer } from 'utils/data-explorer';
import EmbedFrame from 'components/embed-frame';
import { getEmbedConfig } from 'utils/embed';

import GlobalChart from './global-chart';
import TagsComponent from './tags';
import { SETTINGS, CONDITIONAL_SWITCH_OPTIONS, TAGS_DATA } from './constants';

import styles from './styles.scss';

// Embed: the chart takes the height the host page gives the iframe.
const EMBED_CHART_DEFAULT_HEIGHT = 540;
const EMBED_CHART_MIN_HEIGHT = 360;
const EMBED_CHART_MAX_HEIGHT = 760;

const GlobalViewComponent = props => {
  const [chartData, setChartData] = useState(undefined);
  const isStreamlined = getEmbedConfig().isStreamlined;
  const [embedChartHeight, setEmbedChartHeight] = useState(
    EMBED_CHART_DEFAULT_HEIGHT
  );
  const [viewport, setViewport] = useState(null);
  useEffect(() => {
    if (!isStreamlined) return undefined;
    const onResize = () =>
      setViewport(`${window.innerWidth}x${window.innerHeight}`);
    window.addEventListener('resize', onResize);
    // the legend and the note under the chart arrive after the first render
    const frame = document.querySelector('[data-embed-frame]');
    const observer =
      frame && typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(entries =>
          setViewport(`frame ${Math.round(entries[0].contentRect.height)}`)
        )
        : null;
    if (observer) observer.observe(frame);
    return () => {
      window.removeEventListener('resize', onResize);
      if (observer) observer.disconnect();
    };
  }, [isStreamlined]);
  useEffect(() => {
    const frame = document.querySelector('[data-embed-frame]');
    if (!isStreamlined || !frame) return;
    const chart = frame.querySelector('svg[id^="iconic-chart-global"]');
    const drawn = chart && chart.getBoundingClientRect().height;
    // The chart draws a new height one render later: measure only once the
    // height on screen is the one asked for, or the two chase each other.
    if (!drawn || Math.abs(drawn - embedChartHeight) > 1) return;
    const spare = window.innerHeight - frame.getBoundingClientRect().height;
    const next = Math.round(
      Math.max(
        EMBED_CHART_MIN_HEIGHT,
        Math.min(EMBED_CHART_MAX_HEIGHT, drawn + spare)
      )
    );
    if (Math.abs(next - embedChartHeight) > 3) setEmbedChartHeight(next);
  }, [isStreamlined, viewport, chartData, embedChartHeight]);
  const [conditionalNDC, setConditionalNDC] = useState(
    CONDITIONAL_SWITCH_OPTIONS[0]
  );

  const {
    data,
    pngDownloadId,
    handleInfoClick,
    handlePngDownloadModal
  } = props;

  // Generate data explorer link
  const downloadLink = generateLinkToDataExplorer(
    { category: 'ndc_tracker' },
    'ndc-content'
  );

  const { historicalEmissions, ndcs, targets: targetsData, lastUpdated } = data;

  // Calculating historical and projection chart data for display
  const historicalChartData = useMemo(
    () =>
      historicalEmissions
        ?.filter(({ year }) => year >= SETTINGS.chartMinYear)
        ?.map(({ year, value }) => ({
          x: year,
          y: value
        })),
    [historicalEmissions]
  );

  const projectionChartData = useMemo(
    () => [
      {
        x: 2022,
        y: historicalChartData?.[historicalChartData?.length - 1]?.y
      },
      {
        x: 2030,
        y: ndcs?.['2030']?.[conditionalNDC?.value]?.['2020']
      }
    ],
    [ndcs, historicalChartData, conditionalNDC]
  );

  // Calculating reductions data for display on the 2030 and 2035 bars
  const reductionsData = useMemo(
    () => ({
      2035: {
        actual: ndcs?.['2030']?.[conditionalNDC?.value]?.['2020'],
        target: ndcs?.['2035']?.[conditionalNDC?.value]?.['2025']
      }
    }),
    [ndcs, conditionalNDC]
  );

  // Calculating target gaps data for bar display
  const targetGapsData = useMemo(
    () => ({
      upperLimit: {
        target: ndcs?.['2035']?.[conditionalNDC?.value]?.['2025'],
        actual: targetsData?.['2035']?.['2.0C']
      },
      lowerLimit: {
        target: ndcs?.['2035']?.[conditionalNDC?.value]?.['2025'],
        actual: targetsData?.['2035']?.['1.5C']
      }
    }),
    [conditionalNDC, ndcs, targetsData]
  );

  const formattedLastUpdated = useMemo(() => {
    if (!lastUpdated) return null;
    return timeFormat('%B %d, %Y')(new Date(lastUpdated));
  }, [lastUpdated]);

  useEffect(() => {
    setChartData({
      historical: historicalChartData,
      projected: projectionChartData,
      targets: targetsData,
      reductions: reductionsData,
      targetGaps: targetGapsData,
      isConditionalNDC: conditionalNDC?.value === 'conditional',
      lastUpdated
    });
  }, [
    historicalChartData,
    projectionChartData,
    reductionsData,
    targetsData,
    conditionalNDC
  ]);

  const modals = (
    <>
      <ModalPngDownload
        id={pngDownloadId}
        title={
          isStreamlined
            ? 'How much could new NDCs reduce emissions by 2035?'
            : undefined
        }
        selectionSubtitle={isStreamlined ? conditionalNDC.name : undefined}
        fileName={isStreamlined ? 'emissions gap 2035' : undefined}
      >
        <div className={styles.globalDownloadModalWrapper}>
          <GlobalChart
            type="png-download"
            data={chartData}
            compact={isStreamlined}
          />
          <TagsComponent tags={TAGS_DATA[conditionalNDC?.value]} />
          <span className={styles.spacer} />
        </div>
      </ModalPngDownload>
      <ModalMetadata />
      <NdcContentGlobalEmissionsProvider />
    </>
  );

  const conditionalSwitch = (
    <Switch
      options={CONDITIONAL_SWITCH_OPTIONS}
      selectedOption={conditionalNDC.value}
      onClick={setConditionalNDC}
      theme={{
        wrapper: styles.switchWrapper,
        checkedOption: styles.switchSelected
      }}
    />
  );

  if (isStreamlined) {
    return (
      <EmbedFrame
        title="How much could new NDCs reduce emissions by 2035?"
        subtitle={conditionalNDC.name}
        note={formattedLastUpdated && `Last updated on ${formattedLastUpdated}`}
        analyticsName="NDC Global Emissions Reductions"
        shareHeight={840}
        onInfoClick={handleInfoClick}
        onDownloadClick={handlePngDownloadModal}
      >
        <div className={styles.globalWrapper}>
          <div className={styles.embedSwitch}>{conditionalSwitch}</div>
          <GlobalChart data={chartData} compact height={embedChartHeight} />
          <TagsComponent tags={TAGS_DATA[conditionalNDC?.value]} />
        </div>
        {modals}
      </EmbedFrame>
    );
  }

  return (
    <>
      <div className={styles.globalWrapper}>
        <div className={styles.summaryHeader}>
          <div className={styles.summaryDescription} />
          <div className={styles.buttonGroupContainer}>
            <ButtonGroup
              className={styles.buttonGroup}
              buttonsConfig={[
                {
                  type: 'info',
                  onClick: handleInfoClick
                },
                {
                  type: 'share',
                  shareUrl: '/embed/ndcs/global-emissions-reductions',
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
                }
              ]}
            />
          </div>
        </div>

        <div className={styles.chartOptionsContainer}>{conditionalSwitch}</div>

        <GlobalChart data={chartData} />

        <TagsComponent tags={TAGS_DATA[conditionalNDC?.value]} />
        {formattedLastUpdated && (
          <div className={styles.lastUpdated}>
            Last updated on {formattedLastUpdated}
          </div>
        )}
      </div>
      {modals}
    </>
  );
};

GlobalViewComponent.propTypes = {
  data: PropTypes.shape({
    historicalEmissions: PropTypes.object.isRequired,
    targets: PropTypes.object.isRequired,
    ndcs: PropTypes.object.isRequired,
    lastUpdated: PropTypes.string.isRequired
  }).isRequired,
  pngDownloadId: PropTypes.string.isRequired,
  handleInfoClick: PropTypes.func.isRequired,
  handlePngDownloadModal: PropTypes.func.isRequired
};

export default GlobalViewComponent;
