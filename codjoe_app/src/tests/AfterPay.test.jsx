import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import AfterPay from '../views/AfterPay';

/**
 * Tests unitaires — AfterPay
 * La commande est validée par le webhook Stripe côté serveur : la page interroge son statut
 * et n'affiche « confirmée » qu'une fois le paiement validé.
 */

const mocks = vi.hoisted(() => ({
    getOrderById: vi.fn(),
    getUserCart: vi.fn()
}));

vi.mock('../context/CodjoeContext', () => ({
    useCodjoeData: () => ({ ...mocks, userID: 'user-1' })
}));

const renderAt = (url) => render(
    <HelmetProvider>
        <MemoryRouter initialEntries={[url]}>
            <AfterPay />
        </MemoryRouter>
    </HelmetProvider>
);

describe('AfterPay', () => {

    afterEach(() => {
        vi.useRealTimers();
        vi.resetAllMocks();
    });

    it('affiche la confirmation une fois le paiement validé par le webhook', async () => {
        mocks.getOrderById.mockResolvedValue({ paymentStatus: 'completed', orderNumber: 'COD-TEST-1' });

        renderAt('/succesfulPay?order=order-1');

        expect(await screen.findByText(/Commande confirmée/)).toBeInTheDocument();
        expect(screen.getByText(/COD-TEST-1/)).toBeInTheDocument();
        expect(mocks.getOrderById).toHaveBeenCalledWith('order-1');
        // Le panier, vidé côté serveur, est rechargé
        expect(mocks.getUserCart).toHaveBeenCalledWith('user-1');
    });

    it('continue de vérifier tant que le paiement est en attente', async () => {
        vi.useFakeTimers();
        mocks.getOrderById
            .mockResolvedValueOnce({ paymentStatus: 'pending' })
            .mockResolvedValueOnce({ paymentStatus: 'completed', orderNumber: 'COD-TEST-2' });

        renderAt('/succesfulPay?order=order-1');
        await act(async () => { await vi.advanceTimersByTimeAsync(0); });

        expect(screen.getByText(/Confirmation du paiement/)).toBeInTheDocument();
        expect(screen.queryByText(/Commande confirmée/)).toBeNull();

        await act(async () => { await vi.advanceTimersByTimeAsync(2000); });

        expect(screen.getByText(/Commande confirmée/)).toBeInTheDocument();
        expect(mocks.getOrderById).toHaveBeenCalledTimes(2);
    });

    it("affiche l'échec quand la commande est marquée en échec", async () => {
        mocks.getOrderById.mockResolvedValue({ paymentStatus: 'failed' });

        renderAt('/succesfulPay?order=order-1');

        expect(await screen.findByText(/n'a pas abouti/)).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /retour au panier/i })).toHaveAttribute('href', '/cart');
        expect(mocks.getUserCart).not.toHaveBeenCalled();
    });

    it("affiche l'échec quand Stripe signale un refus au retour d'une redirection", () => {
        renderAt('/succesfulPay?order=order-1&redirect_status=failed');

        expect(screen.getByText(/n'a pas abouti/)).toBeInTheDocument();
        expect(mocks.getOrderById).not.toHaveBeenCalled();
    });

});
