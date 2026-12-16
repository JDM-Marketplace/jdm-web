import React from 'react';
import '@testing-library/jest-dom';

import { renderWithProviders as render, testingLibrary } from '../../../util/testHelpers';

import ShareListingButton from './ShareListingButton';

const { screen, userEvent, waitFor } = testingLibrary;

const url = 'https://example.com/jdm-cars/nissan/skyline/r34-gt-t/abc/';
const title = 'R34 GT-T';

describe('ShareListingButton', () => {
  afterEach(() => {
    delete navigator.share;
  });

  it('opens a menu with share links and closes with Escape', async () => {
    const user = userEvent.setup();
    render(<ShareListingButton url={url} title={title} />);

    const button = screen.getByRole('button', { name: 'ListingPage.jdm.share' });
    expect(button).toHaveAttribute('aria-expanded', 'false');

    await user.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('link', { name: 'Facebook' })).toHaveAttribute(
      'href',
      `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`
    );
    expect(screen.getByRole('link', { name: 'WhatsApp' })).toHaveAttribute(
      'href',
      `https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}`
    );
    // No system share sheet in this browser
    expect(
      screen.queryByRole('button', { name: 'ListingPage.jdm.shareMoreOptions' })
    ).not.toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(button).toHaveFocus();
  });

  it('copies the link and says so', async () => {
    const user = userEvent.setup();
    const writeText = jest.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    render(<ShareListingButton url={url} title={title} />);

    await user.click(screen.getByRole('button', { name: 'ListingPage.jdm.share' }));
    await user.click(screen.getByRole('button', { name: 'ListingPage.jdm.copyLink' }));

    expect(writeText).toHaveBeenCalledWith(url);
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('ListingPage.jdm.linkCopied')
    );
    writeText.mockRestore();
  });

  it('offers the system share sheet where the browser has one', async () => {
    const user = userEvent.setup();
    navigator.share = jest.fn(() => Promise.resolve());
    render(<ShareListingButton url={url} title={title} />);

    await user.click(screen.getByRole('button', { name: 'ListingPage.jdm.share' }));
    await user.click(screen.getByRole('button', { name: 'ListingPage.jdm.shareMoreOptions' }));

    expect(navigator.share).toHaveBeenCalledWith({ title, url });
  });
});
