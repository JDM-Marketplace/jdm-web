import React from 'react';

import { FormattedMessage, useIntl } from '../../../../util/reactIntl';

import guideAvif1000 from '../../../../assets/jdm/how-to-photograph-your-car-1000.avif';
import guideAvif1600 from '../../../../assets/jdm/how-to-photograph-your-car-1600.avif';
import guideJpg1000 from '../../../../assets/jdm/how-to-photograph-your-car-1000.jpg';

import css from './PhotoGuide.module.css';

/**
 * "How to Photograph Your Car" guide above the ad form's Submit button (car ads).
 * AVIF at two widths with a JPEG fallback; the full-size link helps on phones,
 * where the guide's small text is hard to read.
 *
 * @component
 * @returns {JSX.Element}
 */
const PhotoGuide = () => {
  const intl = useIntl();
  return (
    <figure className={css.root}>
      <picture>
        <source
          type="image/avif"
          srcSet={`${guideAvif1000} 1000w, ${guideAvif1600} 1600w`}
          sizes="(max-width: 767px) calc(100vw - 48px), 800px"
        />
        <img
          className={css.image}
          src={guideJpg1000}
          width="1000"
          height="567"
          loading="lazy"
          decoding="async"
          alt={intl.formatMessage({ id: 'EditListingAdForm.photoGuideAlt' })}
        />
      </picture>
      <figcaption className={css.caption}>
        <a href={guideAvif1600} target="_blank" rel="noopener noreferrer">
          <FormattedMessage id="EditListingAdForm.photoGuideOpen" />
        </a>
      </figcaption>
    </figure>
  );
};

export default PhotoGuide;
