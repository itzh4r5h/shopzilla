import { Icon } from "./Icon";
import { categoryIcon } from "./category-icons";

export const CategoryIcon = ({ name, size = 24, ...rest }) => <Icon as={categoryIcon(name)} size={size} {...rest} />;
