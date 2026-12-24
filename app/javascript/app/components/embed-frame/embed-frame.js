import { connect } from 'react-redux';
import { withRouter } from 'react-router';
import shareActions from 'components/modal-share/modal-share-actions';
import Component from './embed-frame-component';

export default withRouter(connect(null, shareActions)(Component));
