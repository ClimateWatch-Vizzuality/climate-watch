import React, { useEffect } from 'react';
import PropTypes from 'prop-types';
import Icon from 'components/icon';
import ModalShare from 'components/modal-share';
import infoIcon from 'assets/icons/info.svg';
import downloadIcon from 'assets/icons/download.svg';
import shareIcon from 'assets/icons/share.svg';
import cwLogo from 'assets/icons/cw-logo.svg';
import cx from 'classnames';
import { getEmbedConfig, getFullSiteLink } from 'utils/embed';

import styles from './embed-frame-styles.scss';

const EMBED_BODY_CLASS = 'cw-streamlined-embed';

// Frame of a streamlined embed: title and subtitle on the left, the info,
// download and share icons on the right, the chart in the middle and the
// Climate Watch logo at the bottom right.
function EmbedFrame({
  title,
  subtitle,
  note,
  onInfoClick,
  onDownloadClick,
  analyticsName,
  wide,
  shareHeight,
  setShareModal,
  location,
  children
}) {
  const config = getEmbedConfig(location);
  // Dialogs open outside this component (react-modal mounts them on <body>):
  // the class lets them take a compact shape that fits a small iframe.
  useEffect(() => {
    document.body.classList.add(EMBED_BODY_CLASS);
    return () => document.body.classList.remove(EMBED_BODY_CLASS);
  }, []);
  const shownTitle = config.title || title;
  const shownSubtitle = config.subtitle || subtitle;
  return (
    <div className={cx(styles.frame, { [styles.wide]: wide })} data-embed-frame>
      <div className={styles.header}>
        <div className={styles.titles}>
          {shownTitle && <h1 className={styles.title}>{shownTitle}</h1>}
          {shownSubtitle && <p className={styles.subtitle}>{shownSubtitle}</p>}
        </div>
        {config.showButtons && (
          <div className={styles.buttons}>
            {onInfoClick && (
              <button
                type="button"
                className={styles.button}
                onClick={onInfoClick}
                title="Information"
                aria-label="Information"
              >
                <Icon icon={infoIcon} />
              </button>
            )}
            {onDownloadClick && (
              <button
                type="button"
                className={styles.button}
                onClick={onDownloadClick}
                title="Save as image (PNG)"
                aria-label="Save as image (PNG)"
              >
                <Icon icon={downloadIcon} />
              </button>
            )}
            <button
              type="button"
              className={styles.button}
              onClick={() => setShareModal({ open: true })}
              title="Share"
              aria-label="Share"
            >
              <Icon icon={shareIcon} />
            </button>
          </div>
        )}
      </div>
      <div className={styles.body}>{children}</div>
      <div className={styles.footer}>
        <p className={styles.note}>{note}</p>
        <a
          className={styles.logoLink}
          href={getFullSiteLink(location)}
          target="_blank"
          rel="noopener noreferrer"
          title="Open in Climate Watch"
          aria-label="Open in Climate Watch"
        >
          <Icon className={styles.logo} icon={cwLogo} />
        </a>
      </div>
      <ModalShare
        analyticsName={analyticsName}
        embedTitle={shownTitle}
        embedHeight={shareHeight}
      />
    </div>
  );
}

EmbedFrame.propTypes = {
  title: PropTypes.string,
  subtitle: PropTypes.string,
  note: PropTypes.node,
  onInfoClick: PropTypes.func,
  onDownloadClick: PropTypes.func,
  analyticsName: PropTypes.string,
  wide: PropTypes.bool,
  // height in px the copied embed code asks for
  shareHeight: PropTypes.number,
  setShareModal: PropTypes.func.isRequired,
  location: PropTypes.object.isRequired,
  children: PropTypes.node
};

export default EmbedFrame;
