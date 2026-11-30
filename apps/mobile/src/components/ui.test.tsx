import { render, screen, userEvent } from '@testing-library/react-native';
import { Action, Choice, DataState, Label } from './ui';
import { PreviewProvider, usePreview } from '../lib/preview-context';

function Harness() {
  const { setState,setLocale,setTheme } = usePreview();
  return <><Action title="Greek" onPress={() => setLocale('el')} /><Action title="Dark" onPress={() => setTheme('dark')} /><Action title="Simulate failure" onPress={() => setState('error')} /><Action title="Simulate loading" onPress={() => setState('loading')} /><Action title="Simulate empty" onPress={() => setState('empty')} /><DataState><Label>Preview content</Label></DataState></>;
}
describe('accessible preview components', () => {
  it('renders distinct loading and empty states with recovery', async () => {
    await render(<PreviewProvider><Harness /></PreviewProvider>);
    await userEvent.press(screen.getByRole('button',{ name:'Simulate loading' }));
    expect(screen.getByText('Preparing your preview…')).toBeOnTheScreen();
    await userEvent.press(screen.getByRole('button',{ name:'Show demo content' }));
    await userEvent.press(screen.getByRole('button',{ name:'Simulate empty' }));
    expect(screen.getByText('There is nothing here in this preview state.')).toBeOnTheScreen();
    await userEvent.press(screen.getByRole('button',{ name:'Show demo content' }));
    expect(screen.getByText('Preview content')).toBeOnTheScreen();
  });
  it('never invokes a disabled booking action', async () => {
    const onPress = jest.fn();
    await render(<PreviewProvider><Action title="Booking unavailable" onPress={onPress} disabled /></PreviewProvider>);
    expect(screen.getByRole('button',{ name:'Booking unavailable' })).toBeDisabled();
    await userEvent.press(screen.getByRole('button',{ name:'Booking unavailable' }));
    expect(onPress).not.toHaveBeenCalled();
  });
  it('exposes selected choices as accessible radios and responds to input', async () => {
    const onPress = jest.fn();
    await render(<PreviewProvider><Choice title="Haircut" detail="30 min" price="€15" selected onPress={onPress} /></PreviewProvider>);
    const radio = screen.getByRole('radio',{ name:'Haircut, 30 min, €15' });
    expect(radio).toBeChecked();
    await userEvent.press(radio);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
  it('renders Greek failure and recovery without discarding the preview', async () => {
    await render(<PreviewProvider><Harness /></PreviewProvider>);
    await userEvent.press(screen.getByRole('button',{ name:'Greek' }));
    await userEvent.press(screen.getByRole('button',{ name:'Dark' }));
    await userEvent.press(screen.getByRole('button',{ name:'Simulate failure' }));
    expect(screen.getByRole('alert')).toBeOnTheScreen();
    await userEvent.press(screen.getByRole('button',{ name:'Δοκίμασε ξανά' }));
    expect(screen.getByText('Preview content')).toBeOnTheScreen();
  });
});
