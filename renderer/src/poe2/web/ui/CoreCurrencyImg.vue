<template>
  <div
    class="max-w-full max-h-full"
    :class="{ 'overflow-hidden': overflowHidden }"
  >
    <ui-item-img :icon="icon" />
  </div>
</template>

<script lang="ts">
import { computed, defineComponent } from "vue";
import UiItemImg from "@/poe2/web/ui/UiItemImg.vue";
import { currencyIcon } from "@/web/ui/icons";

export default defineComponent({
  components: {
    UiItemImg,
  },
  props: {
    currency: {
      type: String,
      required: true,
    },
    overflowHidden: {
      type: Boolean,
      default: false,
    },
  },
  setup(props) {
    const icon = computed(() => {
      switch (props.currency.toLowerCase().charAt(0)) {
        case "d":
          return currencyIcon("divine", 2);
        case "c":
          return currencyIcon("chaos", 2);
        case "e":
          return currencyIcon("exalted", 2);
        case "a":
          return "/images/poe2-missing.svg";
        default:
          return "/images/poe2-missing.svg";
      }
    });

    return {
      icon,
    };
  },
});
</script>
