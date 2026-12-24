import { connect } from 'react-redux';
import shareIcon from 'assets/icons/share.svg';
import facebookIcon from 'assets/icons/facebook.svg';
import twitterIcon from 'assets/icons/twitter.svg';
import mailIcon from 'assets/icons/mail.svg';
import linkIcon from 'assets/icons/link.svg';
import codeIcon from 'assets/icons/code.svg';
import copy from 'copy-to-clipboard';
import actions from './modal-share-actions';
import reducers, { initialState } from './modal-share-reducers';
import Component from './modal-share-component';

const DEFAULT_EMBED_HEIGHT = 600;

const mapStateToProps = (
  state,
  {
    shouldEmbedQueryParams = true,
    embedTitle,
    embedHeight = DEFAULT_EMBED_HEIGHT
  }
) => {
  const { isOpen: isModalOpen, sharePath } = state.modalShare;
  const { origin, pathname, search, hash } = location;
  const queryParams = shouldEmbedQueryParams ? search + hash : '';
  const embedUri = `/embed${sharePath ||
    pathname.replace('/embed', '').replace('/contained', '')}`;
  const url = `${origin}${embedUri}${encodeURIComponent(queryParams)}`;
  // The address to paste keeps its query as it is; `url` above, with the query
  // encoded, is the one that goes inside the links to other sites.
  const embedUrl = `${origin}${embedUri}${queryParams}`;
  const copyUrl = () => copy(embedUrl);
  // 100% wide so the embed follows the column of the page that hosts it; the
  // height is one at which the module shows whole in a text column.
  const title = `Climate Watch${embedTitle ? `: ${embedTitle}` : ''}`.replace(
    /"/g,
    '&quot;'
  );
  const iframeCode = `<iframe src="${embedUrl.replace(
    /"/g,
    '%22'
  )}" title="${title}" frameborder="0" allow="clipboard-write" style="width: 100%; height: ${embedHeight}px;"></iframe>`;
  const copyCode = () => copy(iframeCode);
  const shareMenuOptions = [
    {
      key: 'socialOptions',
      options: [
        {
          label: 'Email',
          icon: mailIcon,
          link: `mailto:?subject=Climate%20Watch&body=${url}`
        },
        {
          label: 'Facebook',
          icon: facebookIcon,
          link: `https://www.facebook.com/sharer/sharer.php?u=${url}`
        },
        {
          label: 'Twitter',
          icon: twitterIcon,
          link: `https://twitter.com/intent/tweet?url=${url}`
        }
      ]
    },
    {
      key: 'embedOptions',
      options: [
        {
          label: 'Copy Embed URL',
          icon: linkIcon,
          action: copyUrl
        },
        {
          label: 'Copy Embed code',
          icon: codeIcon,
          action: copyCode
        }
      ]
    }
  ];

  return {
    shareMenuOptions,
    shareIcon,
    isModalOpen
  };
};

const mapDispatchToProps = dispatch => ({
  closeModal: () => dispatch(actions.setShareModal({ open: false }))
});

export { actions, reducers, initialState };

export default connect(mapStateToProps, mapDispatchToProps)(Component);
