import React, { useEffect, useRef } from 'react';
import PropTypes from 'prop-types';
import cx from 'classnames';
import EmbedFrame from 'components/embed-frame';
import Loading from 'components/loading';
import { getEmbedConfig } from 'utils/embed';

import styles from './explore-map-embed-styles.scss';

const MIN_MAP_HEIGHT = 170;
// The legend can sit to the left of the map from this iframe width.
const SIDE_MIN_WIDTH = 700;
// The stacked layout (map on top) is kept unless the side layout shows the
// map at least this much bigger.
const SIDE_GAIN = 1.25;

// The donut is drawn 200px wide. It grows with the room it has, up to this.
const DONUT_SIZE = 200;
const DONUT_MAX_SCALE = 1.4;
const DONUT_MIN_SCALE = 0.6;

// Stacked layout: the donut grows with the iframe's width but never taller
// than the legend next to it, so it does not push the map. Side layout: it
// follows the width of the column.
const setDonutScale = (layoutEl, isSide) => {
  const legend = layoutEl.querySelector(`.${styles.legend}`);
  const side = layoutEl.querySelector(`.${styles.side}`);
  let scale = 1;
  if (isSide && side) {
    scale = side.offsetWidth / (DONUT_SIZE + 60);
  } else if (legend) {
    scale = Math.min(window.innerWidth / 620, legend.offsetHeight / DONUT_SIZE);
  }
  layoutEl.style.setProperty(
    '--donut-scale',
    Math.max(1, Math.min(DONUT_MAX_SCALE, scale)).toFixed(2)
  );
};

const getOverflow = () =>
  document.documentElement.scrollHeight - window.innerHeight;

// When the column with the donut is a little taller than the iframe, the
// donut gives up the difference instead of the page scrolling a few pixels.
const shrinkDonut = layoutEl => {
  const overflow = getOverflow();
  if (overflow <= 0) return;
  const { style } = layoutEl;
  const current = parseFloat(style.getPropertyValue('--donut-scale')) || 1;
  const target = Math.floor((current - overflow / DONUT_SIZE) * 100) / 100;
  if (target < DONUT_MIN_SCALE) return;
  style.setProperty('--donut-scale', target.toFixed(2));
  // the donut was not the tall part: leave it as it was
  if (getOverflow() >= overflow) {
    style.setProperty('--donut-scale', current.toFixed(2));
  }
};

// The map keeps its proportions, so a lower map is a narrower map. Returns
// the height the map can have without the page scrolling.
const getFittingHeight = mapEl => {
  const height = mapEl.offsetHeight;
  const overflow = getOverflow();
  return overflow <= 0 ? height : height - overflow;
};

const shrinkMap = mapEl => {
  const { style } = mapEl;
  const height = mapEl.offsetHeight;
  const width = mapEl.offsetWidth;
  const overflow = getOverflow();
  if (overflow <= 0 || !height || !width) return;
  // a couple of pixels to spare: a rounding leftover would bring a scrollbar
  const target = height - overflow - 3;
  // A map this small is no use: keep it readable and let the iframe scroll.
  if (target < MIN_MAP_HEIGHT) return;
  style.maxWidth = `${Math.floor((target * width) / height)}px`;
  // the legend column was the tall one: a smaller map would not help
  if (getOverflow() >= overflow) style.maxWidth = '';
};

// The host page fixes the iframe's size. Of the two layouts (map on top of
// the legend, or legend to the left of the map) the one that shows the map
// bigger inside that size wins; then, if the content is still taller than
// the iframe, the map gives up the difference. The reader sees title, map,
// legend and logo without scrolling and without an empty band under them.
const fitMapToIframe = (mapEl, layoutEl) => {
  if (!mapEl || !layoutEl) return;
  const { style } = mapEl;
  style.maxWidth = '';
  layoutEl.classList.remove(styles.sideBySide);
  setDonutScale(layoutEl, false);
  const canGoSide =
    layoutEl.classList.contains(styles.withSide) &&
    window.innerWidth >= SIDE_MIN_WIDTH;
  if (canGoSide) {
    const stacked = getFittingHeight(mapEl);
    layoutEl.classList.add(styles.sideBySide);
    setDonutScale(layoutEl, true);
    const side = getFittingHeight(mapEl);
    const keepSide = layoutEl.getAttribute('data-side-first') === 'true';
    if (!keepSide && stacked >= MIN_MAP_HEIGHT && stacked * SIDE_GAIN >= side) {
      layoutEl.classList.remove(styles.sideBySide);
      setDonutScale(layoutEl, false);
    }
  }
  shrinkMap(mapEl);
  shrinkDonut(layoutEl);
};

// Streamlined embed shared by the map modules (Net-Zero, LTS, NDC Explorer):
// the map first, then the legend with the donut chart, or the legend and the
// donut to the left of the map (see fitMapToIframe).
function ExploreMapEmbed({
  title,
  subtitle,
  analyticsName,
  onInfoClick,
  onDownloadClick,
  loading,
  filters,
  map,
  mapOptions,
  legend,
  donut,
  sideFirst,
  children
}) {
  const { showFilters } = getEmbedConfig();
  const hasSide = !!(legend || donut);
  const mapRef = useRef(null);
  const layoutRef = useRef(null);
  const sideRef = useRef(null);
  const optionsRef = useRef(null);
  useEffect(() => {
    fitMapToIframe(mapRef.current, layoutRef.current);
  });
  useEffect(() => {
    const fit = () => fitMapToIframe(mapRef.current, layoutRef.current);
    window.addEventListener('resize', fit);
    // the legend and the map shapes arrive after the first render
    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null;
    if (observer) {
      [sideRef.current, optionsRef.current]
        .filter(Boolean)
        .forEach(el => observer.observe(el));
    }
    const timers = [500, 1500, 4000].map(delay => setTimeout(fit, delay));
    return () => {
      window.removeEventListener('resize', fit);
      if (observer) observer.disconnect();
      timers.forEach(clearTimeout);
    };
  }, [loading, hasSide]);
  return (
    <EmbedFrame
      title={title}
      subtitle={subtitle}
      note="*Click on a country to explore its climate profile."
      analyticsName={analyticsName}
      wide
      shareHeight={760}
      onInfoClick={onInfoClick}
      onDownloadClick={onDownloadClick}
    >
      {showFilters && filters && (
        <div className={styles.filters}>{filters}</div>
      )}
      <div
        ref={layoutRef}
        className={cx(styles.layout, { [styles.withSide]: hasSide })}
        data-side-first={sideFirst ? 'true' : undefined}
      >
        <div className={styles.map} ref={mapRef}>
          {loading && <Loading light className={styles.loader} />}
          {map}
        </div>
        {mapOptions && (
          <div className={styles.mapOptions} ref={optionsRef}>
            {mapOptions}
          </div>
        )}
        {hasSide && !loading && (
          <div className={styles.side} ref={sideRef}>
            {legend && <div className={styles.legend}>{legend}</div>}
            {donut && <div className={styles.donut}>{donut}</div>}
          </div>
        )}
      </div>
      {children}
    </EmbedFrame>
  );
}

ExploreMapEmbed.propTypes = {
  title: PropTypes.string.isRequired,
  subtitle: PropTypes.string,
  analyticsName: PropTypes.string,
  onInfoClick: PropTypes.func,
  onDownloadClick: PropTypes.func,
  loading: PropTypes.bool,
  filters: PropTypes.node,
  map: PropTypes.node.isRequired,
  mapOptions: PropTypes.node,
  legend: PropTypes.node,
  donut: PropTypes.node,
  // legend to the left of the map whenever the iframe is wide enough
  sideFirst: PropTypes.bool,
  children: PropTypes.node
};

export default ExploreMapEmbed;
