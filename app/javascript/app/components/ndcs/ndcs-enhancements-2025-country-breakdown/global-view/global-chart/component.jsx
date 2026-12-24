/* eslint-disable no-mixed-operators */
import React, { useRef, useState, useEffect, useMemo } from 'react';
import PropTypes from 'prop-types';
import { scaleLinear } from 'd3-scale';

import AxisGridComponent from './axis-grid';
import HistoricalDataComponent from './historical-data';
import ProjectedDataComponent from './projected-data';
import TargetsComponent from './targets';
import ReductionsComponent from './reductions';
import TargetGapsComponent from './target-gaps';
import TooltipsComponent from './tooltips';

import styles from './styles.scss';

import { SETTINGS } from '../constants';

// Minimum width at which the chart reads well with a plain linear time axis.
const LINEAR_MIN_WIDTH = 960;
const DEFAULT_HEIGHT = 540;
// Compact mode (embeds): below that width the chart gets narrower in two
// ways. The years (2014 to 2035) stay evenly spaced and shrink together, down
// to COMPACT_YEAR_WIDTH px per year; the two gap bars after 2035 only come as
// close as their labels allow. Bars, arrows and text keep their size.
const COMPACT_YEAR_WIDTH = 12;
// px from 2035 to the 2°C bar, from it to the 1.5°C bar, and after that one
const COMPACT_BARS = [105, 90, 62];
const COMPACT_BAR_YEARS = [5, 5, 3];

const getCompactSegments = domain => {
  const years = domain[1] - domain[0];
  const barYears = COMPACT_BAR_YEARS.reduce((a, b) => a + b, 0);
  return {
    years: [years - barYears, ...COMPACT_BAR_YEARS],
    widths: [(years - barYears) * COMPACT_YEAR_WIDTH, ...COMPACT_BARS]
  };
};

const COMPACT_MIN_WIDTH =
  SETTINGS.chartMargins.left +
  SETTINGS.chartMargins.right +
  getCompactSegments([
    SETTINGS.chartMinYear,
    SETTINGS.chartMaxYear + 13
  ]).widths.reduce((a, b) => a + b, 0);

const getXScale = (domain, plotWidth, compact) => {
  const linearPlot =
    LINEAR_MIN_WIDTH -
    (SETTINGS.chartMargins.left + SETTINGS.chartMargins.right);
  if (!compact || plotWidth >= linearPlot) {
    return scaleLinear()
      .domain(domain)
      .range([0, plotWidth]);
  }
  const totalYears = domain[1] - domain[0];
  const { years, widths } = getCompactSegments(domain);
  const minPlot = widths.reduce((a, b) => a + b, 0);
  const t = Math.max(
    0,
    Math.min(1, (plotWidth - minPlot) / (linearPlot - minPlot))
  );
  const stops = [domain[0]];
  const range = [0];
  years.forEach((length, i) => {
    const linear = (length * linearPlot) / totalYears;
    stops.push(stops[i] + length);
    range.push(range[i] + widths[i] + t * (linear - widths[i]));
  });
  return scaleLinear()
    .domain(stops)
    .range(range);
};

const GlobalChartComponent = ({
  type = 'chart',
  data,
  compact = false,
  height = DEFAULT_HEIGHT
}) => {
  const chartContainer = useRef();
  const [chartContainerWidth, setChartContainerWidth] = useState(undefined);
  // Compact mode on a phone: the box is narrower than the chart can get, so
  // the whole drawing is scaled down to fit (1 = not scaled).
  const [fit, setFit] = useState(1);
  const [chartConfig, setChartConfig] = useState(undefined);

  const {
    historical: historicalData,
    projected: projectedData,
    targets: targetsData,
    reductions: reductionsData,
    targetGaps: targetGapsData
  } = data || {};

  useEffect(() => {
    const onResize = () => {
      const available = chartContainer?.current?.getBoundingClientRect()?.width;
      // Minimum width necessary to display the chart correctly
      const minWidth = compact ? COMPACT_MIN_WIDTH : LINEAR_MIN_WIDTH;
      setChartContainerWidth(Math.max(available, minWidth));
      setFit(
        compact && available && available < minWidth ? available / minWidth : 1
      );
    };

    onResize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [compact]);

  // Calculating chart domains and ticks to display on the axes, based on the data
  const chartDomains = useMemo(() => {
    const xDomain = [SETTINGS.chartMinYear, SETTINGS.chartMaxYear + 13];

    // Figure out all possible Y values displayed in the chart so we can properly
    // create a domain for D3 to display. Knowing the historical + projection data values
    // and taking into account the values for the "remaining gap" bars we can figure out
    // min and max values from here.
    const allYValues = [
      ...(historicalData?.map(({ y }) => y) || []),
      ...(projectedData?.map(({ y }) => y) || []),
      ...(Object.values(targetsData || {})?.reduce(
        (acc, cur) => [
          ...acc,
          ...Object.values(cur || {})?.reduce(
            (acc2, cur2) => [...acc2, cur2],
            []
          )
        ],
        []
      ) || [])
    ].sort();

    // Min and max values to build our Y domain for D3. We'll add some padding
    // so that the bars don't display with the edges on the SVG edges.
    const yDomain = [
      10, // Should be allYValues[0] - 10, but we're capping it for display purposes
      allYValues[allYValues?.length - 1] + 7
    ];

    return {
      x: xDomain,
      y: yDomain
    };
  }, [historicalData, projectedData]);

  const chartTicks = useMemo(() => {
    // We're displaying years in 5 year increments, we can base the ticks
    // on whether the number is divisible by 5 (2010, 2015, etc)
    const xTicks = Array.from(
      {
        length: SETTINGS.chartMaxYear - SETTINGS.chartMinYear + 1
      },
      (_, k) => k + SETTINGS.chartMinYear
    ).filter(val => val % 5 === 0);

    // We're displaying emissions in 10 year increments, we can base the ticks
    // on whether the number is divisible by 5 (20gt, 30Gt, etc)
    const yTicks = Array.from(
      {
        length: chartDomains?.y?.[1] + 1 - chartDomains?.y?.[0]
      },
      (_, k) => k + chartDomains?.y?.[0]
    ).filter(val => val % 10 === 0);

    return {
      x: xTicks,
      y: yTicks
    };
  }, [historicalData, chartDomains]);

  useEffect(() => {
    // Chart dimensions
    const dimensions = {
      width: chartContainerWidth,
      height: Math.round(height / fit)
    };

    // Scales
    const yScale = scaleLinear()
      .domain(chartDomains.y)
      .range([
        dimensions?.height -
          (SETTINGS.chartMargins.top + SETTINGS.chartMargins.bottom),
        0
      ]);

    const xScale = getXScale(
      chartDomains.x,
      chartContainerWidth -
        (SETTINGS.chartMargins.left + SETTINGS.chartMargins.right),
      compact
    );

    // Chart config
    setChartConfig({
      chartId: `#iconic-chart-global-${type}`,
      margins: SETTINGS.chartMargins,
      dimensions: dimensions?.width && dimensions,
      domains: chartDomains?.x && chartDomains?.y && chartDomains,
      axis: {
        x: { ticks: chartTicks.x },
        y: { ticks: chartTicks.y }
      },
      scales: {
        x: xScale,
        y: yScale
      },
      data
    });
  }, [
    type,
    compact,
    height,
    fit,
    chartContainerWidth,
    historicalData,
    projectedData,
    reductionsData,
    targetsData,
    targetGapsData
  ]);

  const hasData =
    !!historicalData &&
    !!projectedData &&
    !!targetsData &&
    !!reductionsData &&
    !!targetGapsData;
  const chartReady = !!chartConfig && !!chartConfig?.dimensions;

  return (
    <div className={styles.chartContainer}>
      <div ref={chartContainer} className={styles.chartContainerGlobal}>
        <svg
          id={`${chartConfig?.chartId?.substring(1)}`}
          width={chartContainerWidth * fit || undefined}
          height={chartConfig?.dimensions?.height * fit || undefined}
          viewBox={
            fit < 1 && chartConfig?.dimensions
              ? `0 0 ${chartContainerWidth} ${chartConfig.dimensions.height}`
              : undefined
          }
        >
          {hasData && chartReady && (
            <>
              <AxisGridComponent chartConfig={chartConfig} />
              <HistoricalDataComponent chartConfig={chartConfig} />
              <ProjectedDataComponent chartConfig={chartConfig} />
              <TargetsComponent chartConfig={chartConfig} />
              <ReductionsComponent chartConfig={chartConfig} />
              <TargetGapsComponent chartConfig={chartConfig} />
            </>
          )}
        </svg>
        <TooltipsComponent data={data} />
      </div>
    </div>
  );
};

GlobalChartComponent.propTypes = {
  type: 'chart' || 'png-download',
  compact: PropTypes.bool,
  height: PropTypes.number,
  data: PropTypes.shape({
    historical: PropTypes.array,
    projected: PropTypes.array,
    targets: PropTypes.object,
    reductions: PropTypes.object,
    targetGaps: PropTypes.object
  })
};

export default GlobalChartComponent;
