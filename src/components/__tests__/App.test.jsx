import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../../App.jsx';

describe('App', () => {
  it('opens on the first sample with a chart and a summary table', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Chart Playground' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Chart: Revenue by channel/ })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Total' })).toBeInTheDocument();
  });

  it('says the data is invented', () => {
    render(<App />);
    expect(screen.getByText(/the sample datasets are invented/i)).toBeInTheDocument();
  });

  it('switches datasets', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'API latency' }));
    expect(screen.getByRole('img', { name: /Response time by percentile/ })).toBeInTheDocument();
    expect(screen.getByText(/15 rows, 4 columns/)).toBeInTheDocument();
  });

  it('reports the parsed shape of the data', () => {
    render(<App />);
    expect(screen.getByText(/12 rows, 3 columns/)).toBeInTheDocument();
  });

  it('drops the chart when the data has no numeric column', async () => {
    const user = userEvent.setup();
    render(<App />);
    const box = screen.getByLabelText('CSV data');
    await user.clear(box);
    await user.type(box, 'a,b\nx,y');
    expect(screen.getByText(/Pick an X column/i)).toBeInTheDocument();
  });
});
