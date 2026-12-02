import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockApi, renderApp, apiMock, currentLocation, fail } from './utils';
import { categories, services } from './fixtures';
vi.mock('../services/api',()=>({default:{get:vi.fn(),post:vi.fn(),patch:vi.fn(),delete:vi.fn()}}));
beforeAll(()=>vi.stubGlobal('IntersectionObserver',class { observe(){} unobserve(){} disconnect(){} }));
afterAll(()=>vi.unstubAllGlobals());
const publicData={'GET /categories':categories,'GET /services':services,'GET /shops':[]};
describe('redesigned public experience',()=>{
 it('uses real categories and requires coordinates before requesting nearby providers',async()=>{
  mockApi(publicData);renderApp('/');
  expect(await screen.findByRole('heading',{name:/explore services near you/i})).toBeInTheDocument();
  expect(await screen.findByRole('link',{name:/electrician explore services/i})).toHaveAttribute('href','/services?category=electrician');
  expect(screen.getByText(/your neighborhood starts with your location/i)).toBeInTheDocument();
  expect(apiMock().get.mock.calls.some(([url])=>url.startsWith('/providers/nearby'))).toBe(false);
  expect(screen.queryByText(/100%/)).not.toBeInTheDocument();
 });
 it('passes search text to the existing service discovery route',async()=>{
  mockApi(publicData);const user=userEvent.setup();renderApp('/');
  await user.type(await screen.findByRole('searchbox',{name:/search services/i}),'fan repair');
  await user.click(screen.getByRole('button',{name:/find a service/i}));
  await waitFor(()=>expect(currentLocation()).toBe('/services?search=fan%20repair'));
  expect(await screen.findByRole('heading',{name:/explore hyperlocal services/i})).toBeInTheDocument();
  expect(apiMock().get).toHaveBeenCalledWith(expect.stringContaining('search=fan+repair'));
 });
 it('provides keyboard-operated FAQ answers with expanded state',async()=>{
  mockApi(publicData);const user=userEvent.setup();renderApp('/');
  const question=await screen.findByRole('button',{name:'What is SevaSetu?'});
  expect(question).toHaveAttribute('aria-expanded','false');question.focus();await user.keyboard('{Enter}');
  expect(question).toHaveAttribute('aria-expanded','true');
  expect(screen.getByRole('region',{name:'What is SevaSetu?'})).toHaveTextContent('connects customers');
  await user.keyboard('{Enter}');expect(question).toHaveAttribute('aria-expanded','false');
 });
 it('closes mobile navigation with Escape and returns focus to its trigger',async()=>{
  mockApi(publicData);const user=userEvent.setup();renderApp('/');
  const trigger=await screen.findByRole('button',{name:'Open navigation menu'});await user.click(trigger);
  const dialog=screen.getByRole('dialog',{name:'Explore SevaSetu'});
  expect(within(dialog).getByRole('link',{name:'Contact'})).toHaveAttribute('href','/contact');
  expect(document.body.style.overflow).toBe('hidden');await user.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();expect(trigger).toHaveFocus();expect(document.body.style.overflow).not.toBe('hidden');
 });
 it('shows category request failures with a retry action',async()=>{
  mockApi({...publicData,'GET /categories':()=>fail('Catalog temporarily unavailable',503)});renderApp('/');
  expect(await screen.findByRole('alert')).toHaveTextContent('Catalog temporarily unavailable');
  expect(screen.getByRole('button',{name:'Retry'})).toBeInTheDocument();
 });
});
describe('redesigned account recovery and registration',()=>{
 it('opens provider registration from its CTA and keeps passwords hidden by default',async()=>{
  mockApi(publicData);const user=userEvent.setup();renderApp('/register?role=PROVIDER');
  expect(await screen.findByRole('button',{name:/service provider offer your expertise/i})).toHaveAttribute('aria-pressed','true');
  expect(screen.getByRole('textbox',{name:/business.*trade name/i})).toBeInTheDocument();
  const password=screen.getByLabelText(/^create password/i);expect(password).toHaveAttribute('type','password');
  await user.click(screen.getByRole('button',{name:'Show password'}));expect(password).toHaveAttribute('type','text');
  await user.click(screen.getByRole('button',{name:'Hide password'}));expect(password).toHaveAttribute('type','password');
  expect(screen.queryByRole('button',{name:/admin/i})).not.toBeInTheDocument();
 });
 it('confirms password recovery without displaying returned development tokens',async()=>{
  mockApi({'POST /auth/forgot-password':{resetToken:'must-not-render'}});const user=userEvent.setup();renderApp('/forgot-password');
  await user.type(await screen.findByLabelText(/email address/i),'test@example.com');await user.click(screen.getByRole('button',{name:'Send Reset Link'}));
  expect(await screen.findByRole('status')).toHaveTextContent('Check your email');expect(screen.queryByText('must-not-render')).not.toBeInTheDocument();
 });
 it('accepts the emailed reset route and applies the backend eight-character policy',async()=>{
  mockApi({'POST /auth/reset-password':{}});const user=userEvent.setup();renderApp('/reset-password/test-token');
  await user.type(await screen.findByLabelText(/^new password/i),'short');await user.type(screen.getByLabelText(/^confirm new password/i),'short');await user.click(screen.getByRole('button',{name:'Save New Password'}));
  expect(screen.getByRole('alert')).toHaveTextContent('8 characters');expect(apiMock().post).not.toHaveBeenCalled();
  await user.clear(screen.getByLabelText(/^new password/i));await user.type(screen.getByLabelText(/^new password/i),'NewPass123');await user.clear(screen.getByLabelText(/^confirm new password/i));await user.type(screen.getByLabelText(/^confirm new password/i),'NewPass123');await user.click(screen.getByRole('button',{name:'Save New Password'}));
  await waitFor(()=>expect(apiMock().post).toHaveBeenCalledWith('/auth/reset-password',{token:'test-token',newPassword:'NewPass123'}));
  expect(await screen.findByText('Password updated')).toBeInTheDocument();
 });
});
