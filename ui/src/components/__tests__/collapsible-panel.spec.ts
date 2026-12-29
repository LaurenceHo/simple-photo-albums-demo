import CollapsiblePanel from '@/components/CollapsiblePanel.vue';
import { mount } from '@vue/test-utils';
import PrimeVue from 'primevue/config';
import { describe, expect, it } from 'vitest';

const mountPanel = (collapsed?: boolean) =>
  mount(CollapsiblePanel, {
    props: { dataTestId: 'panel', collapsed },
    slots: { header: 'Featured', default: '<p>Body</p>' },
    global: { plugins: [PrimeVue] },
  });

describe('CollapsiblePanel.vue', () => {
  it('starts open and says so to assistive technology', () => {
    const wrapper = mountPanel();
    const header = wrapper.find('button');

    expect(wrapper.attributes('data-test-id')).toBe('panel');
    expect(header.text()).toBe('Featured');
    expect(header.attributes('aria-expanded')).toBe('true');
  });

  it('honours an initially collapsed model without unmounting the content', () => {
    const wrapper = mountPanel(true);

    expect(wrapper.find('button').attributes('aria-expanded')).toBe('false');
    // Hidden, not removed: the carousel inside must keep its position across a toggle.
    expect(wrapper.find('p').exists()).toBe(true);
    const content = wrapper.find<HTMLElement>('[data-pc-name="accordioncontent"]');
    expect(content.element.style.display).toBe('none');
  });

  it('emits the new collapsed state each time the header is clicked', async () => {
    const wrapper = mountPanel(false);

    await wrapper.find('button').trigger('click');
    await wrapper.setProps({ collapsed: true });
    await wrapper.find('button').trigger('click');

    expect(wrapper.emitted('update:collapsed')).toEqual([[true], [false]]);
  });
});
