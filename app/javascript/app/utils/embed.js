import qs from 'query-string';

// Query params that configure an embed. They are read here and nowhere else,
// so the modules keep working when a param is missing or unknown.
//   filters=true    show the module's dropdown filters
//   table=true      show the data table (modules that have one)
//   buttons=false   hide the info, download and share icons
//   title=...       replace the module's default title
//   subtitle=...    replace the subtitle built from the selection
export const EMBED_CONFIG_PARAMS = [
  'filters',
  'table',
  'buttons',
  'title',
  'subtitle'
];

export const getEmbedConfig = (location = window.location) => {
  const isEmbed = location.pathname.includes('/embed');
  const search = qs.parse(location.search);
  const isNdcp = search.isNdcp === 'true';
  // The NDC Partnership site keeps the embed it has today.
  const isStreamlined = isEmbed && !isNdcp;
  return {
    isEmbed,
    isStreamlined,
    showFilters: !isStreamlined || search.filters === 'true',
    showTable: !isStreamlined || search.table === 'true',
    showButtons: !isStreamlined || search.buttons !== 'false',
    title: isStreamlined ? search.title : undefined,
    subtitle: isStreamlined ? search.subtitle : undefined
  };
};

// Address of the same view on the main site, for the logo link.
export const getFullSiteLink = (location = window.location) => {
  const search = qs.parse(location.search);
  EMBED_CONFIG_PARAMS.forEach(param => delete search[param]);
  const query = qs.stringify(search);
  const pathname = location.pathname.replace('/embed', '');
  return `${pathname}${query ? `?${query}` : ''}`;
};

// "Net-zero Target Status for World"
export const getEmbedSubtitle = (label, locationNames) => {
  if (!label) return null;
  const names = (locationNames || []).filter(Boolean);
  if (!names.length) return label;
  const sentence =
    names.length > 3
      ? `${names.slice(0, 3).join(', ')} and ${names.length - 3} more`
      : names.join(', ').replace(/, ([^,]*)$/, ' and $1');
  return `${label} for ${sentence}`;
};

// A click that leaves the chart (a country on a map) must not load the whole
// site inside the host page's iframe: streamlined embeds open a new tab.
export const navigateFromChart = (history, path) => {
  if (getEmbedConfig().isStreamlined) {
    window.open(path, '_blank', 'noopener');
  } else {
    history.push(path);
  }
};

export default {
  getEmbedConfig,
  getFullSiteLink,
  getEmbedSubtitle,
  navigateFromChart
};
