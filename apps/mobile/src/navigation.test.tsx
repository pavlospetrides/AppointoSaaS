import { renderRouter,screen,testRouter } from 'expo-router/testing-library';
import { userEvent } from '@testing-library/react-native';

describe('actual Expo routes', () => {
  it('opens a provider deep link and completes only an uncommitted review, preserving selection on back', async () => {
    await renderRouter('app',{ initialUrl:'/booking/forma/service?preview=synthetic' });
    expect(screen).toHavePathname('/booking/forma/service');
    expect(screen.getByRole('button',{ name:'Continue' })).toBeDisabled();
    await userEvent.press(screen.getByRole('radio',{ name:/Haircut/ }));
    await userEvent.press(screen.getByRole('link',{ name:'Continue' }));
    expect(screen).toHavePathname('/booking/forma/staff');
    await userEvent.press(screen.getByRole('radio',{ name:/Any qualified professional/ }));
    await userEvent.press(screen.getByRole('link',{ name:'Continue' }));
    expect(screen).toHavePathname('/booking/forma/time');
    await userEvent.press(screen.getByTestId('calendar-day-2026-12-02'));
    await userEvent.press(screen.getByRole('radio',{ name:'10:00' }));
    await userEvent.press(screen.getByRole('button',{ name:'Review appointment' }));
    expect(screen).toHavePathname('/booking/forma/review');
    expect(screen.getByRole('button',{ name:'Booking is unavailable in this demo' })).toBeDisabled();
    expect(screen.getByText('Nothing has been reserved. Your selection is a preview only.')).toBeOnTheScreen();
    await testRouter.back('/booking/forma/time?preview=synthetic');
    expect(screen.getByRole('button',{ name:'Review appointment' })).toBeOnTheScreen();
  },30000);
  it('does not invent a selection for a direct review deep link', async () => {
    await renderRouter('app',{ initialUrl:'/booking/forma/review?preview=synthetic' });
    expect(screen.getByText('Choose a service, professional, date and time first.')).toBeOnTheScreen();
    expect(screen.queryByRole('button',{ name:'Booking is unavailable in this demo' })).toBeNull();
  });
});
