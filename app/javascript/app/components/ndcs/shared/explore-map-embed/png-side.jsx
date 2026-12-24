import React from 'react';
import PropTypes from 'prop-types';
import { PieChart } from 'cw-components';
import CustomInnerHoverLabel from 'components/ndcs/shared/donut-custom-label';

import styles from './explore-map-embed-styles.scss';

// Saved image of a streamlined map embed: the legend with the donut chart
// next to it, as on screen.
function PngSide({ legend, emissionsCardData, theme }) {
  const hasDonut = !!(emissionsCardData && emissionsCardData.data);
  return (
    <div className={styles.pngSide}>
      {legend}
      {hasDonut && (
        <div className={styles.pngDonut}>
          <PieChart
            data={emissionsCardData.data}
            width={200}
            config={emissionsCardData.config}
            customInnerHoverLabel={p => <CustomInnerHoverLabel {...p} />}
            theme={theme}
          />
        </div>
      )}
    </div>
  );
}

PngSide.propTypes = {
  legend: PropTypes.node,
  emissionsCardData: PropTypes.object,
  theme: PropTypes.object
};

export default PngSide;
