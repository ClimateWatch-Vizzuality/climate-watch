import React, { PureComponent } from 'react';
import Proptypes from 'prop-types';
import { renderRoutes, matchRoutes } from 'react-router-config';
import CountriesProvider from 'providers/countries-provider';
import RegionsProvider from 'providers/regions-provider/regions-provider';
import { isPageNdcp } from 'utils/navigation';
import { getEmbedConfig } from 'utils/embed';
import { watchVisibleWidth } from 'utils/embed-visible-width';
import cwLogo from 'assets/icons/cw-logo.svg';
import cx from 'classnames';
import Icon from 'components/icon';

import layout from 'styles/layout';
import styles from './embed-styles.scss';

class Embed extends PureComponent {
  state = { visiblePart: null };

  componentDidMount() {
    this.stopWatching = watchVisibleWidth(visiblePart =>
      this.setState({ visiblePart })
    );
  }

  componentWillUnmount() {
    if (this.stopWatching) this.stopWatching();
  }

  // When the host page cuts the iframe (see utils/embed-visible-width), the
  // embed stays inside the part on screen and scrolls sideways.
  renderInVisiblePart(content) {
    const { visiblePart } = this.state;
    return (
      <div
        className={cx(styles.visiblePart, { [styles.cut]: !!visiblePart })}
        style={
          visiblePart
            ? { marginLeft: visiblePart.left, width: visiblePart.width }
            : null
        }
      >
        <div
          className={styles.fullWidth}
          style={visiblePart ? { width: window.innerWidth } : null}
        >
          {visiblePart && (
            <p
              className={styles.scrollHint}
              style={{ width: visiblePart.width }}
            >
              Scroll sideways to see the whole chart &rarr;
            </p>
          )}
          {content}
        </div>
      </div>
    );
  }

  render() {
    const { route, location } = this.props;
    const link = location.pathname
      .replace('/embed', '')
      .replace('/contained', '');
    const isNdcp = isPageNdcp(location);
    const [match] = matchRoutes(route.routes, location.pathname);
    const isStreamlined =
      !!(match && match.route.streamlined) &&
      getEmbedConfig(location).isStreamlined;
    if (isStreamlined) {
      // The module draws its own frame (components/embed-frame): no border,
      // no gray footer band.
      return this.renderInVisiblePart(
        <div className={styles.embedStreamlined}>
          <CountriesProvider />
          {/* Same request as the emissions chart makes: with two different
              ones the last answer wins, and the plain list leaves the chart
              without regions ("No region is selected"). */}
          <RegionsProvider includeGHGSources />
          {renderRoutes(route.routes)}
        </div>
      );
    }
    return this.renderInVisiblePart(
      <div className={cx(styles.embed, { [styles.embedNdcp]: isNdcp })}>
        <CountriesProvider />
        <RegionsProvider />
        <div className={cx(layout.content, styles.embedContent)}>
          {renderRoutes(route.routes)}
        </div>
        {!isNdcp && (
          <div className={styles.footer}>
            <a href={link} target="_blank" rel="noopener noreferrer">
              <Icon className={styles.logo} icon={cwLogo} />
            </a>
          </div>
        )}
      </div>
    );
  }
}

Embed.propTypes = {
  route: Proptypes.object.isRequired,
  location: Proptypes.object.isRequired
};

export default Embed;
