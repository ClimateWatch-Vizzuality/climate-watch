/* eslint-disable no-mixed-operators */
import React from 'react';
import { connect } from 'react-redux';
import html2canvas from 'html2canvas';
import kebabCase from 'lodash/kebabCase';
import computedStyleToInlineStyle from 'computed-style-to-inline-style';
import { PropTypes } from 'prop-types';
import actions from './modal-png-download-actions';
import reducers, { initialState } from './modal-png-download-reducers';
import mapStateToProps from './modal-png-download-selectors';
import Component from './modal-png-download-component';

const ModalPngDownloadContainer = props => {
  function handleCloseModal() {
    const { setModalPngDownload } = props;
    setModalPngDownload({ open: null });
  }

  function downloadImage(dataUrl) {
    const link = document.createElement('a');
    link.download = `cw-${kebabCase(props.fileName || props.title)}.png`;
    link.href = dataUrl;
    link.click();
  }

  function handlePngToCanvasDownload() {
    const { id } = props;
    const node = document.querySelector(`#modal-png-content-${id}`);
    const nodePosition = node.getBoundingClientRect();
    const padding = 20;
    const { width, height } = nodePosition;

    // We scale the image to have a better resolution for the final screenshot
    const SCALE = 4;
    if (!node.parentElement) return;
    const config = {
      y: 0 - padding,
      x: 0 - padding,
      width: width + padding * 2,
      height: height + padding * 2,
      scale: SCALE,
      useCORS: true,
      onclone: clonedDocument => {
        const logo = clonedDocument.getElementById(`modal-png-logo-${id}`);
        const style = document.createElement('style');
        // Append font to fix unit font on the chart
        style.innerHTML = `
          @font-face {
            font-family: Lato;
            src: url('../fonts/Lato-Regular.woff2') format('woff2'),
            url('../fonts/Lato-Regular.woff') format('woff');
           }
        `;
        clonedDocument.getElementsByTagName('BODY')[0].appendChild(style);
        logo.setAttribute('height', '25px');
        logo.setAttribute('width', '180px');
      }
    };

    // This inline style computing is needed to fix the unit font on the chart
    computedStyleToInlineStyle(node, {
      recursive: true,
      properties: ['font-size', 'font-family', 'font-weight']
    });

    html2canvas(node, config)
      .then(function (canvas) {
        const dataUrl = canvas.toDataURL();
        downloadImage(dataUrl);
      })
      .catch(error => console.error(error));
  }

  return (
    <Component
      {...props}
      onRequestClose={handleCloseModal}
      handlePngDownload={handlePngToCanvasDownload}
    />
  );
};

ModalPngDownloadContainer.propTypes = {
  title: PropTypes.string.isRequired,
  // name of the saved file when the title makes a poor one
  fileName: PropTypes.string
};

export { actions, reducers, initialState };

export default connect(mapStateToProps, actions)(ModalPngDownloadContainer);
